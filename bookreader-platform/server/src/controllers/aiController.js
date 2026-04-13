const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { findBookBySlugOrId } = require('../utils/findBook');
const { assertCanAccessBookPage } = require('../utils/bookAccess');
const { askAboutBook, summarizePage, generateQuiz, generateFlashcards, explainSimply, translateToHindi, defineWord } = require('../services/aiService');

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

// Extract text from a PDF page (using pdfjs)
const extractPageText = async (pdfPath, pageNumber) => {
  const fs = require('fs');
  const path = require('path');
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');

  const fullPath = path.resolve(pdfPath);
  const data = new Uint8Array(fs.readFileSync(fullPath));
  const doc = await pdfjsLib.getDocument({ data }).promise;

  if (pageNumber > doc.numPages) return '';

  const page = await doc.getPage(pageNumber);
  const textContent = await page.getTextContent();
  const text = textContent.items.map((item) => item.str).join(' ');
  doc.destroy();
  return text;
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

  let pageText = '';
  if (pageNumber) {
    try {
      pageText = await extractPageText(book.pdfFile, pageNumber);
    } catch {
      // If text extraction fails, proceed without page context
    }
  }

  const answer = await askAboutBook(book.title, book.author, pageText, question);

  res.status(200).json(new ApiResponse(200, withQuota(req, {
    question,
    answer,
    bookTitle: book.title,
    pageNumber: pageNumber || null,
  })));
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

  const pageText = await extractPageText(book.pdfFile, pageNumber);
  if (!pageText.trim()) {
    throw new ApiError(400, 'Could not extract text from this page');
  }

  const summary = await summarizePage(book.title, pageText, pageNumber);

  res.status(200).json(new ApiResponse(200, withQuota(req, { summary, pageNumber })));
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

  // Extract text from current page and 2 surrounding pages for better context
  let combinedText = '';
  for (let p = Math.max(1, pageNumber - 1); p <= Math.min(book.totalPages, pageNumber + 1); p++) {
    try {
      combinedText += await extractPageText(book.pdfFile, p) + '\n';
    } catch { /* skip */ }
  }

  if (!combinedText.trim()) {
    throw new ApiError(400, 'Could not extract text from these pages');
  }

  const questions = await generateQuiz(book.title, combinedText, Math.min(count, 10));

  res.status(200).json(new ApiResponse(200, withQuota(req, { questions, pageNumber })));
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

  let combinedText = '';
  for (let p = Math.max(1, pageNumber - 1); p <= Math.min(book.totalPages, pageNumber + 1); p++) {
    try {
      combinedText += await extractPageText(book.pdfFile, p) + '\n';
    } catch { /* skip */ }
  }

  if (!combinedText.trim()) {
    throw new ApiError(400, 'Could not extract text from these pages');
  }

  const cards = await generateFlashcards(book.title, combinedText, Math.min(count, 10));

  res.status(200).json(new ApiResponse(200, withQuota(req, { flashcards: cards, pageNumber })));
});

// @desc    Explain a concept simply
// @route   POST /api/ai/explain
const explain = asyncHandler(async (req, res) => {
  const { bookId, concept } = req.body;

  if (!concept) throw new ApiError(400, 'Concept is required');

  const book = bookId ? await findBookBySlugOrId(bookId) : null;
  const bookTitle = book ? book.title : 'General';

  const explanation = await explainSimply(concept, bookTitle);

  res.status(200).json(new ApiResponse(200, withQuota(req, { concept, explanation })));
});

// @desc    Translate page to Hindi
// @route   POST /api/ai/translate
const translate = asyncHandler(async (req, res) => {
  const { bookId, pageNumber } = req.body;

  if (!bookId || !pageNumber) throw new ApiError(400, 'Book ID and page number are required');

  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Purchase or subscription required to translate this page',
  });

  const pageText = await extractPageText(book.pdfFile, pageNumber);
  if (!pageText.trim()) {
    throw new ApiError(400, 'Could not extract text from this page');
  }

  const translated = await translateToHindi(pageText, book.title);

  res.status(200).json(new ApiResponse(200, withQuota(req, { translated, pageNumber, language: 'hi' })));
});

// @desc    Define a word using AI
// @route   POST /api/ai/define
const define = asyncHandler(async (req, res) => {
  const { bookId, word } = req.body;

  if (!word || !word.trim()) throw new ApiError(400, 'Word is required');

  const sanitizedWord = word.trim().slice(0, 100);
  const book = bookId ? await findBookBySlugOrId(bookId) : null;
  const bookTitle = book ? book.title : 'General';

  const definition = await defineWord(sanitizedWord, bookTitle);

  res.status(200).json(new ApiResponse(200, withQuota(req, definition)));
});

// @desc    Extract raw page text (for TTS, no AI processing)
// @route   POST /api/ai/page-text
const getPageText = asyncHandler(async (req, res) => {
  const { bookId, pageNumber } = req.body;

  if (!bookId || !pageNumber) throw new ApiError(400, 'Book ID and page number are required');

  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  await assertCanAccessBookPage({ book, user: req.user, pageNumber });

  const pageText = await extractPageText(book.pdfFile, pageNumber);

  res.status(200).json(new ApiResponse(200, { text: pageText, pageNumber }));
});

module.exports = { askQuestion, summarize, quiz, flashcards, explain, translate, define, getPageText };
