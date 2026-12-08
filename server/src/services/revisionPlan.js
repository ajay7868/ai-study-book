const Book = require('../models/Book');
const ReadingProgress = require('../models/ReadingProgress');
const RevisionItem = require('../models/RevisionItem');
const Doubt = require('../models/Doubt');
const AIQuizSession = require('../models/AIQuizSession');
const QuizPass = require('../models/QuizPass');
const { canAccessBookPage } = require('../utils/bookAccess');
const { topicsFromPages } = require('./mastery');

const emptyPage = (bookId, pageNumber) => ({
  bookId: String(bookId),
  pageNumber: Number(pageNumber),
  passes: [],
  failures: [],
  quizRevisionFailures: [],
  failedSessions: 0,
  openDoubt: false,
  openQuizMiss: false,
  revision: 'none',
  visited: false,
});

const noteRevision = (page, item) => {
  if (item.clearedAt) {
    if (page.revision !== 'open') page.revision = 'cleared';
  } else {
    page.revision = 'open';
  }
  if (item.reason === 'doubt' && !item.clearedAt) page.openDoubt = true;
  if (item.reason === 'quiz') {
    if (!item.clearedAt) page.openQuizMiss = true;
    page.quizRevisionFailures.push(item.createdAt);
  }
};

const loadRevisionPlan = async (user, now = new Date()) => {
  const userId = user.id;
  const [passDocs, sessions, items, doubts, progressDocs] = await Promise.all([
    QuizPass.find({ user: userId }).select('book pageNumber at').lean(),
    AIQuizSession.find({ user: userId, submittedAt: { $ne: null } })
      .select('book pageNumber submittedAt score')
      .lean(),
    RevisionItem.find({ user: userId }).select('book pageNumber reason clearedAt createdAt').lean(),
    Doubt.find({ user: userId }).select('book pageNumber isResolved').lean(),
    ReadingProgress.find({ user: userId }).select('book pagesVisited').lean(),
  ]);

  const pages = new Map();
  const bucket = (bookId, pageNumber) => {
    const key = `${bookId}:${pageNumber}`;
    if (!pages.has(key)) pages.set(key, emptyPage(bookId, pageNumber));
    return pages.get(key);
  };

  passDocs.forEach((pass) => {
    bucket(pass.book, pass.pageNumber).passes.push(pass.at);
  });
  sessions.forEach((session) => {
    const page = bucket(session.book, session.pageNumber);
    const correct = session.score?.correctCount || 0;
    const total = session.score?.totalQuestions || 0;
    if (correct > 0) page.passes.push(session.submittedAt);
    if (total > 0 && correct < total) {
      page.failures.push(session.submittedAt);
      page.failedSessions += 1;
    }
  });
  items.forEach((item) => noteRevision(bucket(item.book, item.pageNumber), item));
  doubts.forEach((doubt) => {
    if (doubt.isResolved === false) bucket(doubt.book, doubt.pageNumber).openDoubt = true;
  });
  progressDocs.forEach((progress) => {
    (progress.pagesVisited || []).forEach((pageNumber) => {
      bucket(progress.book, pageNumber).visited = true;
    });
  });

  const bookIds = [...new Set([...pages.values()].map((page) => page.bookId))];
  const books = await Book.find({ _id: { $in: bookIds } })
    .select('title slug isFree previewPages visibility university chapters isPublished')
    .lean();
  const bookMap = new Map(books.map((book) => [String(book._id), book]));

  const inputs = [];
  for (const page of pages.values()) {
    const book = bookMap.get(page.bookId);
    if (!book || book.isPublished === false || !book.slug) continue;
    const failures = page.failedSessions > 0
      ? page.failures
      : page.failures.concat(page.quizRevisionFailures);
    const canRead = await canAccessBookPage({ book, user, pageNumber: page.pageNumber });
    inputs.push({
      bookId: page.bookId,
      title: book.title,
      slug: book.slug,
      pageNumber: page.pageNumber,
      chapters: book.chapters || [],
      passes: page.passes,
      failures,
      openDoubt: page.openDoubt,
      openQuizMiss: page.openQuizMiss,
      revision: page.revision,
      visited: page.visited,
      canRead,
    });
  }

  return topicsFromPages(inputs, now);
};

module.exports = { loadRevisionPlan };
