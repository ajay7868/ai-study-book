const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { findBookBySlugOrId } = require('../utils/findBook');
const { assertCanAccessBookPage } = require('../utils/bookAccess');
const { askAboutBook, summarizePage, generateQuiz, generateFlashcards, explainSimply, translateToHindi, defineWord } = require('../services/aiService');
const { getPageText: loadStoredPageText } = require('../services/bookTextIndexService');
const { consumeAiQuota } = require('../middleware/aiQuota');
const AIQuizSession = require('../models/AIQuizSession');
const QuizPass = require('../models/QuizPass');
const { awardPoints } = require('../services/loyaltyService');
const { enqueueRevision } = require('../services/revisionQueue');

// Attach AI quota info to response data
const withQuota = (req, data) => {
  if (req.aiQuota) {
    data.quota = {
      tier: req.aiQuota.tier.toLowerCase(),
      used: req.aiQuota.used,
      limit: req.aiQuota.limit,
      remaining: req.aiQuota.remaining,
    };
  }
  return data;
};

const isTransientAiError = (err) => {
  if (err?.isNotConfigured) return false;
  if (err?.isAiTransient) return true;
  const statusCode = err?.statusCode || err?.status || err?.response?.status;
  if ([429, 502, 503, 504].includes(statusCode)) return true;

  const message = String(err?.message || '').toLowerCase();
  return [
    'googlegenerativeai error',
    'service unavailable',
    'high demand',
    'temporarily unavailable',
    'resource exhausted',
    'rate limit',
    'timeout',
    'timed out',
    'socket hang up',
    'econnreset',
    'etimedout',
  ].some((snippet) => message.includes(snippet));
};

const executeAiOperation = async (operation) => {
  try {
    return await operation();
  } catch (err) {
    if (isTransientAiError(err)) {
      throw new ApiError(503, 'AI service is temporarily busy. Please try again in a moment.');
    }
    throw err;
  }
};

const pageTextOrEmpty = async (book, pageNumber) => {
  try {
    return await loadStoredPageText(book, pageNumber);
  } catch {
    return '';
  }
};

const neighborText = async (book, pageNumber) => {
  let combined = '';
  for (let p = Math.max(1, pageNumber - 1); p <= Math.min(book.totalPages, pageNumber + 1); p++) {
    combined += `${await pageTextOrEmpty(book, p)}\n`;
  }
  return combined;
};

const sendAiResult = async (req, res, data) => {
  if (req.aiFeature) {
    const usage = await consumeAiQuota(req.user.id, req.aiFeature);
    if (req.aiQuota && usage) {
      req.aiQuota.used = usage.requestCount;
      req.aiQuota.remaining = Math.max(0, req.aiQuota.limit - usage.requestCount);
    }
  }
  res.status(200).json(new ApiResponse(200, withQuota(req, data)));
};

// @desc    Ask AI about current book/page
// @route   POST /api/ai/ask
const askQuestion = asyncHandler(async (req, res) => {
  const { bookId, pageNumber, question } = req.body;

  if (!question) throw new ApiError(400, 'Question is required');

  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  if (pageNumber) {
    await assertCanAccessBookPage({
      book,
      user: req.user,
      pageNumber,
      errorMessage: 'Purchase or subscription required to use AI on this page',
    });
  }

  const pageText = pageNumber ? await pageTextOrEmpty(book, pageNumber) : '';

  const answer = await executeAiOperation(() => askAboutBook(book.title, book.author, pageText, question));

  await sendAiResult(req, res, {
    question,
    answer,
    bookTitle: book.title,
    pageNumber: pageNumber || null,
  });
});

// @desc    Summarize a page
// @route   POST /api/ai/summarize
const summarize = asyncHandler(async (req, res) => {
  const { bookId, pageNumber } = req.body;

  if (!bookId || !pageNumber) throw new ApiError(400, 'Book ID and page number are required');

  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Purchase or subscription required to summarize this page',
  });

  const pageText = await pageTextOrEmpty(book, pageNumber);
  if (!pageText.trim()) {
    throw new ApiError(400, 'Could not extract text from this page');
  }

  const summary = await executeAiOperation(() => summarizePage(book.title, pageText, pageNumber));

  await sendAiResult(req, res, { summary, pageNumber });
});

// @desc    Generate quiz from page(s)
// @route   POST /api/ai/quiz
const quiz = asyncHandler(async (req, res) => {
  const { bookId, pageNumber, count = 5 } = req.body;

  if (!bookId || !pageNumber) throw new ApiError(400, 'Book ID and page number are required');

  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Purchase or subscription required to generate a quiz for this page',
  });

  const combinedText = await neighborText(book, pageNumber);

  if (!combinedText.trim()) {
    throw new ApiError(400, 'Could not extract text from these pages');
  }

  const questions = await executeAiOperation(() => generateQuiz(book.title, combinedText, Math.min(count, 10)));
  const quizSession = await AIQuizSession.create({
    user: req.user.id,
    book: book._id,
    pageNumber,
    questions,
  });

  await sendAiResult(req, res, {
    questions,
    pageNumber,
    quizSessionId: quizSession._id,
  });
});

// @desc    Submit quiz answers and award points for correct answers
// @route   POST /api/ai/quiz/submit
const submitQuiz = asyncHandler(async (req, res) => {
  const { quizSessionId, answers } = req.body;
  if (!quizSessionId) throw new ApiError(400, 'quizSessionId is required');
  if (!answers || typeof answers !== 'object') throw new ApiError(400, 'answers are required');

  const session = await AIQuizSession.findOne({ _id: quizSessionId, user: req.user.id });
  if (!session) throw new ApiError(404, 'Quiz session not found');

  if (session.submittedAt) {
    return res.status(200).json(new ApiResponse(200, {
      correctCount: session.score.correctCount,
      totalQuestions: session.score.totalQuestions,
      pointsAwarded: session.score.pointsAwarded,
      alreadySubmitted: true,
    }));
  }

  let correctCount = 0;
  let missedQuestion = '';
  session.questions.forEach((q, idx) => {
    const raw = answers[idx];
    const selected = Number(raw);
    if (!Number.isNaN(selected) && selected === q.correctAnswer) {
      correctCount += 1;
    } else if (!missedQuestion) {
      missedQuestion = q.question;
    }
  });

  const totalQuestions = session.questions.length;
  const pointsPerCorrect = Math.max(1, parseInt(process.env.LOYALTY_POINTS_PER_CORRECT_QUIZ || '2', 10));
  const maxQuizPoints = Math.max(1, parseInt(process.env.LOYALTY_MAX_QUIZ_POINTS || '20', 10));
  const intendedPoints = Math.min(maxQuizPoints, correctCount * pointsPerCorrect);

  const awardResult = await awardPoints({
    userId: req.user.id,
    source: 'quiz_correct_answer',
    points: intendedPoints,
    metadata: {
      quizSessionId: session._id,
      bookId: session.book,
      pageNumber: session.pageNumber,
      correctCount,
      totalQuestions,
    },
  });

  if (missedQuestion) {
    await enqueueRevision({
      userId: req.user.id,
      bookId: session.book,
      pageNumber: session.pageNumber,
      reason: 'quiz',
      text: missedQuestion,
    });
  }

  session.submittedAt = new Date();
  session.score = {
    correctCount,
    totalQuestions,
    pointsAwarded: awardResult.awarded || 0,
  };
  await session.save();

  if (correctCount > 0) {
    await QuizPass.create({
      user: req.user.id,
      book: session.book,
      pageNumber: session.pageNumber,
      at: session.submittedAt,
    });
  }

  res.status(200).json(new ApiResponse(200, {
    correctCount,
    totalQuestions,
    pointsAwarded: session.score.pointsAwarded,
    alreadySubmitted: false,
  }));
});

// @desc    Generate flashcards from page(s)
// @route   POST /api/ai/flashcards
const flashcards = asyncHandler(async (req, res) => {
  const { bookId, pageNumber, count = 5 } = req.body;

  if (!bookId || !pageNumber) throw new ApiError(400, 'Book ID and page number are required');

  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Purchase or subscription required to generate flashcards for this page',
  });

  const combinedText = await neighborText(book, pageNumber);

  if (!combinedText.trim()) {
    throw new ApiError(400, 'Could not extract text from these pages');
  }

  const cards = await executeAiOperation(() => generateFlashcards(book.title, combinedText, Math.min(count, 10)));

  await sendAiResult(req, res, { flashcards: cards, pageNumber });
});

// @desc    Explain a concept simply
// @route   POST /api/ai/explain
const explain = asyncHandler(async (req, res) => {
  const { bookId, concept } = req.body;

  if (!concept) throw new ApiError(400, 'Concept is required');

  const book = bookId ? await findBookBySlugOrId(bookId) : null;
  const bookTitle = book ? book.title : 'General';

  const explanation = await executeAiOperation(() => explainSimply(concept, bookTitle));

  await sendAiResult(req, res, { concept, explanation });
});

// @desc    Translate page to Hindi
// @route   POST /api/ai/translate
const translate = asyncHandler(async (req, res) => {
  const { bookId, pageNumber, language = 'Hindi' } = req.body;

  if (!bookId || !pageNumber) throw new ApiError(400, 'Book ID and page number are required');

  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Purchase or subscription required to translate this page',
  });

  const pageText = await pageTextOrEmpty(book, pageNumber);
  if (!pageText.trim()) {
    throw new ApiError(400, 'Could not extract text from this page');
  }

  const translated = await executeAiOperation(() => translateToHindi(pageText, book.title, language));

  await sendAiResult(req, res, { translated, pageNumber, language });
});

// @desc    Define a word using AI
// @route   POST /api/ai/define
const define = asyncHandler(async (req, res) => {
  const { bookId, word } = req.body;

  if (!word || !word.trim()) throw new ApiError(400, 'Word is required');

  const sanitizedWord = word.trim().slice(0, 100);
  const book = bookId ? await findBookBySlugOrId(bookId) : null;
  const bookTitle = book ? book.title : 'General';

  const definition = await executeAiOperation(() => defineWord(sanitizedWord, bookTitle));

  await sendAiResult(req, res, definition);
});

// @desc    Extract raw page text (for TTS, no AI processing)
// @route   POST /api/ai/page-text
const getPageText = asyncHandler(async (req, res) => {
  const { bookId, pageNumber } = req.body;

  if (!bookId || !pageNumber) throw new ApiError(400, 'Book ID and page number are required');

  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  await assertCanAccessBookPage({ book, user: req.user, pageNumber });

  const pageText = await pageTextOrEmpty(book, pageNumber);

  res.status(200).json(new ApiResponse(200, { text: pageText, pageNumber }));
});

module.exports = { askQuestion, summarize, quiz, submitQuiz, flashcards, explain, translate, define, getPageText };
