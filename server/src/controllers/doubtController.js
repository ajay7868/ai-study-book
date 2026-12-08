const Doubt = require('../models/Doubt');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { findBookBySlugOrId } = require('../utils/findBook');
const { assertCanAccessBookPage } = require('../utils/bookAccess');
const { getPageText: loadStoredPageText } = require('../services/bookTextIndexService');
const { askAboutBook } = require('../services/aiService');
const { enqueueRevision } = require('../services/revisionQueue');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Extract text helper
const extractPageText = async (book, pageNumber) => {
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
  const { readPdfBytes } = require('../services/pdfService');
  const data = new Uint8Array(await readPdfBytes(book));
  const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
  if (pageNumber > doc.numPages) return '';
  const page = await doc.getPage(pageNumber);
  const textContent = await page.getTextContent();
  const text = textContent.items.map((item) => item.str).join(' ');
  doc.destroy();
  return text;
};

// @desc    Ask a doubt (gets AI answer + saved for future students)
// @route   POST /api/doubts/:bookId
const askDoubt = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { pageNumber, question } = req.body;

  if (!pageNumber || !question) throw new ApiError(400, 'Page number and question are required');

  const book = await findBookBySlugOrId(bookId);
  if (!book) throw new ApiError(404, 'Book not found');

  const parsedPage = parseInt(pageNumber, 10);
  if (Number.isNaN(parsedPage) || parsedPage < 1 || (book.totalPages && parsedPage > book.totalPages)) {
    throw new ApiError(400, 'Invalid page number');
  }
  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber: parsedPage,
    errorMessage: 'Purchase or subscription required to ask doubts on this page',
  });

  // Check if same question already exists on this page
  const existing = await Doubt.findOne({
    book: book._id,
    pageNumber: parsedPage,
    question: { $regex: new RegExp(escapeRegex(String(question).slice(0, 50)), 'i') },
  }).populate('user', 'name');

  if (existing) {
    return res.status(200).json(new ApiResponse(200, {
      doubt: existing,
      fromCache: true,
    }, 'This doubt was already answered!'));
  }

  // Get AI answer
  let aiAnswer = '';
  try {
    let pageText = '';
    try {
      pageText = await loadStoredPageText(book, parsedPage);
    } catch {
      pageText = '';
    }
    if (!pageText) {
      pageText = await extractPageText(book, parsedPage);
    }
    aiAnswer = await askAboutBook(book.title, book.author, pageText, question);
  } catch {
    aiAnswer = 'AI could not generate an answer. The community may help!';
  }

  const doubt = await Doubt.create({
    book: book._id,
    pageNumber: parsedPage,
    user: req.user.id,
    question,
    aiAnswer,
  });

  await doubt.populate('user', 'name');

  await enqueueRevision({
    userId: req.user.id,
    bookId: book._id,
    pageNumber: parsedPage,
    reason: 'doubt',
    text: question,
  });

  res.status(201).json(new ApiResponse(201, { doubt, fromCache: false }, 'Doubt resolved by AI'));
});

// @desc    Get doubts for a page (crowdsourced board)
// @route   GET /api/doubts/:bookId/:pageNumber
const getPageDoubts = asyncHandler(async (req, res) => {
  const { bookId, pageNumber } = req.params;

  const book = await findBookBySlugOrId(bookId);
  if (!book) throw new ApiError(404, 'Book not found');

  const doubts = await Doubt.find({
    book: book._id,
    pageNumber: parseInt(pageNumber),
  })
    .populate('user', 'name')
    .sort({ upvotes: -1, createdAt: -1 })
    .limit(20);

  res.status(200).json(new ApiResponse(200, {
    doubts,
    count: doubts.length,
    pageNumber: parseInt(pageNumber),
  }));
});

// @desc    Get doubt count per page (for badge display)
// @route   GET /api/doubts/:bookId/counts
const getDoubtCounts = asyncHandler(async (req, res) => {
  const { bookId } = req.params;

  const book = await findBookBySlugOrId(bookId);
  if (!book) throw new ApiError(404, 'Book not found');

  const counts = await Doubt.aggregate([
    { $match: { book: book._id } },
    { $group: { _id: '$pageNumber', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  const countMap = {};
  counts.forEach((c) => { countMap[c._id] = c.count; });

  res.status(200).json(new ApiResponse(200, { counts: countMap }));
});

// @desc    Upvote a doubt
// @route   POST /api/doubts/:id/upvote
const upvoteDoubt = asyncHandler(async (req, res) => {
  const doubt = await Doubt.findById(req.params.id);
  if (!doubt) throw new ApiError(404, 'Doubt not found');

  const userId = req.user.id;
  const index = doubt.upvotes.indexOf(userId);

  if (index > -1) {
    doubt.upvotes.splice(index, 1);
  } else {
    doubt.upvotes.push(userId);
  }

  await doubt.save();
  res.status(200).json(new ApiResponse(200, { upvotes: doubt.upvotes.length }));
});

module.exports = { askDoubt, getPageDoubts, getDoubtCounts, upvoteDoubt };
