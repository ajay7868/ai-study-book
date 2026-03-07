const AuthorQA = require('../models/AuthorQA');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// Strip HTML tags for defense-in-depth against XSS
const stripHtml = (str) => typeof str === 'string' ? str.replace(/<[^>]*>/g, '') : str;

// @desc    Get Q&A for a book
// @route   GET /api/author-qa/:bookId
const getBookQA = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { status, limit = 20 } = req.query;

  const filter = { book: bookId };
  const allowedStatuses = ['pending', 'answered', 'closed'];
  if (status && allowedStatuses.includes(status)) {
    filter.status = status;
  }

  const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 20));

  const questions = await AuthorQA.find(filter)
    .populate('user', 'name')
    .populate('answeredBy', 'name')
    .populate('replies.user', 'name')
    .populate('replies.vendor', 'name')
    .sort({ createdAt: -1 })
    .limit(limitNum);

  const total = await AuthorQA.countDocuments(filter);

  res.status(200).json(new ApiResponse(200, { questions, total }));
});

// @desc    Ask a question
// @route   POST /api/author-qa/:bookId
const askQuestion = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { question } = req.body;

  if (!question || !question.trim()) throw new ApiError(400, 'Question is required');

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  const qa = await AuthorQA.create({
    book: bookId,
    user: req.user.id,
    question: stripHtml(question.trim()),
  });

  res.status(201).json(new ApiResponse(201, { qa }, 'Question submitted'));
});

// @desc    Vendor answers a question
// @route   PUT /api/author-qa/:qaId/answer
const answerQuestion = asyncHandler(async (req, res) => {
  const { answer } = req.body;
  if (!answer || !answer.trim()) throw new ApiError(400, 'Answer is required');

  const qa = await AuthorQA.findById(req.params.qaId).populate('book', 'vendor');
  if (!qa) throw new ApiError(404, 'Question not found');

  // Verify vendor owns this book (vendorAuth sets req.user with role 'vendor')
  if (!qa.book.vendor || qa.book.vendor.toString() !== req.user.id.toString()) {
    throw new ApiError(403, 'Not authorized to answer this question');
  }

  qa.answer = stripHtml(answer.trim());
  qa.answeredBy = req.user.id;
  qa.answeredAt = new Date();
  qa.status = 'answered';
  await qa.save();

  res.status(200).json(new ApiResponse(200, { qa }, 'Answer posted'));
});

// @desc    Add reply to a thread
// @route   POST /api/author-qa/:qaId/reply
const addReply = asyncHandler(async (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) throw new ApiError(400, 'Reply content is required');

  const qa = await AuthorQA.findById(req.params.qaId);
  if (!qa) throw new ApiError(404, 'Question not found');

  if (qa.replies.length >= 50) throw new ApiError(400, 'Maximum replies reached');

  const reply = { content: stripHtml(content.trim()), createdAt: new Date() };
  if (req.user && req.user.role === 'vendor') {
    reply.vendor = req.user.id;
  } else if (req.user) {
    reply.user = req.user.id;
  }

  qa.replies.push(reply);
  await qa.save();

  res.status(201).json(new ApiResponse(201, { qa }, 'Reply added'));
});

// @desc    Upvote a question
// @route   PUT /api/author-qa/:qaId/upvote
const upvoteQuestion = asyncHandler(async (req, res) => {
  const qa = await AuthorQA.findById(req.params.qaId);
  if (!qa) throw new ApiError(404, 'Question not found');

  const userId = req.user.id.toString();
  const hasUpvoted = qa.upvotes.some((id) => id.toString() === userId);

  if (hasUpvoted) {
    qa.upvotes = qa.upvotes.filter((id) => id.toString() !== userId);
  } else {
    qa.upvotes.push(req.user.id);
  }

  await qa.save();

  res.status(200).json(new ApiResponse(200, { upvotes: qa.upvotes.length, hasUpvoted: !hasUpvoted }));
});

// @desc    Get pending questions for vendor's books
// @route   GET /api/vendor/qa
const getVendorPendingQA = asyncHandler(async (req, res) => {
  const vendorBooks = await Book.find({ vendor: req.user.id }).select('_id title').lean();
  const bookIds = vendorBooks.map((b) => b._id);

  const questions = await AuthorQA.find({
    book: { $in: bookIds },
    status: 'pending',
  })
    .populate('user', 'name')
    .populate('book', 'title')
    .sort({ createdAt: -1 });

  res.status(200).json(new ApiResponse(200, { questions }));
});

module.exports = { getBookQA, askQuestion, answerQuestion, addReply, upvoteQuestion, getVendorPendingQA };
