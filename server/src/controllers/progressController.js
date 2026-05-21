const ReadingProgress = require('../models/ReadingProgress');
const ReadingChallenge = require('../models/ReadingChallenge');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { awardPoints } = require('../services/loyaltyService');

// @desc    Save/update reading progress
// @route   PUT /api/progress/:bookId
const saveProgress = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { pageNumber } = req.body;

  if (!pageNumber || pageNumber < 1) {
    throw new ApiError(400, 'Valid page number is required');
  }

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const isCompleted = pageNumber >= book.totalPages;

  const progress = await ReadingProgress.findOneAndUpdate(
    { user: req.user.id, book: bookId },
    {
      lastPageRead: pageNumber,
      isCompleted,
      lastReadAt: new Date(),
      $max: { totalPagesRead: pageNumber },
    },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  // Auto-update reading challenges when a book is completed
  if (isCompleted) {
    try {
      const activeChallenges = await ReadingChallenge.find({
        user: req.user.id,
        type: 'books_count',
        isActive: true,
        isCompleted: false,
      });
      for (const challenge of activeChallenges) {
        if (!challenge.booksCompleted.some((id) => id.toString() === bookId)) {
          challenge.booksCompleted.push(bookId);
          challenge.current = challenge.booksCompleted.length;
          if (challenge.current >= challenge.target) {
            challenge.isCompleted = true;
            challenge.completedAt = new Date();
            await awardPoints({
              userId: req.user.id,
              source: 'challenge_completed',
              metadata: { challengeId: challenge._id },
            });
          }
          await challenge.save();
        }
      }
    } catch { /* silent - don't fail the progress save */ }
  }

  res.status(200).json(new ApiResponse(200, { progress }, 'Progress saved'));
});

// @desc    Get progress for a specific book
// @route   GET /api/progress/:bookId
const getProgress = asyncHandler(async (req, res) => {
  const { bookId } = req.params;

  const progress = await ReadingProgress.findOne({
    user: req.user.id,
    book: bookId,
  });

  res.status(200).json(
    new ApiResponse(200, {
      progress: progress || { lastPageRead: 0, totalPagesRead: 0, isCompleted: false },
    })
  );
});

// @desc    Get all reading progress (for "Continue Reading")
// @route   GET /api/progress
const getAllProgress = asyncHandler(async (req, res) => {
  const { limit = 6 } = req.query;

  const progressList = await ReadingProgress.find({
    user: req.user.id,
    isCompleted: false,
  })
    .populate({
      path: 'book',
      select: 'title author coverImage totalPages category isFree price',
      populate: { path: 'category', select: 'name slug' },
    })
    .sort({ lastReadAt: -1 })
    .limit(parseInt(limit));

  // Filter out unpublished books
  const filtered = progressList.filter((p) => p.book && p.book.isPublished !== false);

  const items = filtered.map((p) => ({
    ...p.book.toObject(),
    lastPageRead: p.lastPageRead,
    totalPagesRead: p.totalPagesRead,
    progress: Math.round((p.lastPageRead / p.book.totalPages) * 100),
    lastReadAt: p.lastReadAt,
  }));

  res.status(200).json(new ApiResponse(200, { books: items }));
});

module.exports = { saveProgress, getProgress, getAllProgress };
