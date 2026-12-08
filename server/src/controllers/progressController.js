const ReadingProgress = require('../models/ReadingProgress');
const ReadingChallenge = require('../models/ReadingChallenge');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { awardPoints } = require('../services/loyaltyService');
const { updateStreak } = require('./gamificationController');
const { enqueueRevision, clearOpenForPage } = require('../services/revisionQueue');

// @desc    Save/update reading progress
// @route   PUT /api/progress/:bookId
const saveProgress = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const pageNumber = Number(req.body.pageNumber);

  if (!pageNumber || pageNumber < 1) {
    throw new ApiError(400, 'Valid page number is required');
  }

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const isCompleted = pageNumber >= book.totalPages;

  const existing = await ReadingProgress.findOne({ user: req.user.id, book: book._id });
  if (existing && existing.lastPageRead !== pageNumber) {
    await enqueueRevision({
      userId: req.user.id,
      bookId: book._id,
      pageNumber: existing.lastPageRead,
      reason: 'unfinished',
      text: 'Left unfinished',
    });
    await clearOpenForPage({
      userId: req.user.id,
      bookId: book._id,
      pageNumber,
    });
  }

  const update = {
    $set: {
      lastPageRead: pageNumber,
      isCompleted,
      lastReadAt: new Date(),
    },
    $addToSet: { pagesVisited: pageNumber },
  };
  let progress;
  try {
    progress = await ReadingProgress.findOneAndUpdate(
      { user: req.user.id, book: bookId },
      update,
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
    progress = await ReadingProgress.findOneAndUpdate(
      { user: req.user.id, book: bookId },
      update,
      { returnDocument: 'after', runValidators: true }
    );
  }

  const pagesRead = (progress.pagesVisited || []).length;
  if (progress.totalPagesRead !== pagesRead) {
    progress.totalPagesRead = pagesRead;
    await progress.save();
  }

  try {
    await updateStreak(req.user.id);
  } catch { /* streak must not block the save */ }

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
