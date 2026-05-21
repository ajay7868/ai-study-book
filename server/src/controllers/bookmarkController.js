const Bookmark = require('../models/Bookmark');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { awardPoints } = require('../services/loyaltyService');

// @desc    Toggle bookmark on a page
// @route   POST /api/bookmarks/:bookId
const toggleBookmark = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { pageNumber, label } = req.body;

  if (!pageNumber || pageNumber < 1) {
    throw new ApiError(400, 'Valid page number is required');
  }

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const existing = await Bookmark.findOne({
    user: req.user.id,
    book: bookId,
    pageNumber,
  });

  if (existing) {
    await Bookmark.findByIdAndDelete(existing._id);
    res.status(200).json(new ApiResponse(200, { bookmarked: false }, 'Bookmark removed'));
  } else {
    const bookmark = await Bookmark.create({
      user: req.user.id,
      book: bookId,
      pageNumber,
      label: label || `Page ${pageNumber}`,
    });
    await awardPoints({
      userId: req.user.id,
      source: 'bookmark_created',
      metadata: { bookId, pageNumber },
    });
    res.status(201).json(new ApiResponse(201, { bookmarked: true, bookmark }, 'Bookmark added'));
  }
});

// @desc    Get all bookmarks for a book
// @route   GET /api/bookmarks/:bookId
const getBookmarks = asyncHandler(async (req, res) => {
  const bookmarks = await Bookmark.find({
    user: req.user.id,
    book: req.params.bookId,
  }).sort({ pageNumber: 1 });

  res.status(200).json(new ApiResponse(200, { bookmarks }));
});

// @desc    Delete a bookmark
// @route   DELETE /api/bookmarks/:id
const deleteBookmark = asyncHandler(async (req, res) => {
  const bookmark = await Bookmark.findOneAndDelete({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!bookmark) {
    throw new ApiError(404, 'Bookmark not found');
  }

  res.status(200).json(new ApiResponse(200, null, 'Bookmark deleted'));
});

module.exports = { toggleBookmark, getBookmarks, deleteBookmark };
