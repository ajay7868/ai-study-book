const Favorite = require('../models/Favorite');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Toggle favorite for a book
// @route   POST /api/favorites/:bookId
const toggleFavorite = asyncHandler(async (req, res) => {
  const { bookId } = req.params;

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const existing = await Favorite.findOne({ user: req.user.id, book: bookId });

  if (existing) {
    await Favorite.findByIdAndDelete(existing._id);
    res.status(200).json(new ApiResponse(200, { isFavorited: false }, 'Removed from favorites'));
  } else {
    await Favorite.create({ user: req.user.id, book: bookId });
    res.status(200).json(new ApiResponse(200, { isFavorited: true }, 'Added to favorites'));
  }
});

// @desc    Get user's favorite books
// @route   GET /api/favorites
const getFavorites = asyncHandler(async (req, res) => {
  const { page = 1, limit = 12 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const [favorites, total] = await Promise.all([
    Favorite.find({ user: req.user.id })
      .populate({
        path: 'book',
        select: '-pdfFile',
        populate: { path: 'category', select: 'name slug' },
      })
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Favorite.countDocuments({ user: req.user.id }),
  ]);

  const books = favorites
    .filter((f) => f.book && f.book.isPublished)
    .map((f) => ({ ...f.book.toObject(), isFavorited: true }));

  res.status(200).json(
    new ApiResponse(200, {
      books,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    })
  );
});

module.exports = { toggleFavorite, getFavorites };
