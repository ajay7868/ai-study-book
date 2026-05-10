const Review = require('../models/Review');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// Recalculate and update book rating stats
const recalculateBookRating = async (bookId) => {
  const stats = await Review.aggregate([
    { $match: { book: bookId, isApproved: true } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Book.findByIdAndUpdate(bookId, {
    averageRating: stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0,
    totalReviews: stats[0]?.count || 0,
  });
};

// @desc    Submit a review
// @route   POST /api/reviews/:bookId
const createReview = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { rating, text } = req.body;

  if (!rating || rating < 1 || rating > 5) {
    throw new ApiError(400, 'Rating must be between 1 and 5');
  }

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const existing = await Review.findOne({ user: req.user.id, book: bookId });
  if (existing) {
    throw new ApiError(400, 'You have already reviewed this book. Use PUT to update.');
  }

  const review = await Review.create({
    user: req.user.id,
    book: bookId,
    rating,
    text: text || '',
  });

  await recalculateBookRating(book._id);
  await review.populate('user', 'name phone');

  res.status(201).json(new ApiResponse(201, { review }, 'Review submitted'));
});

// @desc    Get reviews for a book
// @route   GET /api/reviews/:bookId
const getReviews = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { page = 1, limit = 10 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = { book: bookId, isApproved: true };

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate('user', 'name phone')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Review.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      reviews,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    })
  );
});

// @desc    Update own review
// @route   PUT /api/reviews/:id
const updateReview = asyncHandler(async (req, res) => {
  const { rating, text } = req.body;

  const review = await Review.findOne({ _id: req.params.id, user: req.user.id });
  if (!review) {
    throw new ApiError(404, 'Review not found');
  }

  if (rating) review.rating = rating;
  if (text !== undefined) review.text = text;
  await review.save();

  await recalculateBookRating(review.book);
  await review.populate('user', 'name phone');

  res.status(200).json(new ApiResponse(200, { review }, 'Review updated'));
});

// @desc    Delete own review
// @route   DELETE /api/reviews/:id
const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, user: req.user.id });
  if (!review) {
    throw new ApiError(404, 'Review not found');
  }

  const bookId = review.book;
  await Review.findByIdAndDelete(req.params.id);
  await recalculateBookRating(bookId);

  res.status(200).json(new ApiResponse(200, null, 'Review deleted'));
});

// @desc    Admin: Get all reviews (moderation queue)
// @route   GET /api/admin/reviews
const getAdminReviews = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, isApproved, isReported } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = {};
  if (isApproved !== undefined) filter.isApproved = isApproved === 'true';
  if (isReported !== undefined) filter.isReported = isReported === 'true';

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate('user', 'name phone')
      .populate('book', 'title author')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Review.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      reviews,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    })
  );
});

// @desc    Admin: Approve/reject review
// @route   PUT /api/admin/reviews/:id
const moderateReview = asyncHandler(async (req, res) => {
  const { isApproved } = req.body;

  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { isApproved },
    { returnDocument: 'after' }
  ).populate('user', 'name phone').populate('book', 'title');

  if (!review) {
    throw new ApiError(404, 'Review not found');
  }

  await recalculateBookRating(review.book._id);

  res.status(200).json(new ApiResponse(200, { review }, `Review ${isApproved ? 'approved' : 'rejected'}`));
});

// @desc    Admin: Delete review
// @route   DELETE /api/admin/reviews/:id
const adminDeleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) {
    throw new ApiError(404, 'Review not found');
  }

  const bookId = review.book;
  await Review.findByIdAndDelete(req.params.id);
  await recalculateBookRating(bookId);

  res.status(200).json(new ApiResponse(200, null, 'Review deleted'));
});

module.exports = {
  createReview,
  getReviews,
  updateReview,
  deleteReview,
  getAdminReviews,
  moderateReview,
  adminDeleteReview,
};
