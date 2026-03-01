const Wishlist = require('../models/Wishlist');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const toggleWishlist = asyncHandler(async (req, res) => {
  const { bookId } = req.params;

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  const existing = await Wishlist.findOne({ user: req.user.id, book: bookId });

  if (existing) {
    await Wishlist.findByIdAndDelete(existing._id);
    res.status(200).json(new ApiResponse(200, { isWishlisted: false }, 'Removed from wishlist'));
  } else {
    await Wishlist.create({ user: req.user.id, book: bookId });
    res.status(200).json(new ApiResponse(200, { isWishlisted: true }, 'Added to wishlist'));
  }
});

const getWishlist = asyncHandler(async (req, res) => {
  const { page = 1, limit = 12 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const [items, total] = await Promise.all([
    Wishlist.find({ user: req.user.id })
      .populate({
        path: 'book',
        select: '-pdfFile',
        populate: { path: 'category', select: 'name slug' },
      })
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Wishlist.countDocuments({ user: req.user.id }),
  ]);

  const books = items
    .filter((w) => w.book && w.book.isPublished !== false)
    .map((w) => ({ ...w.book.toObject(), isWishlisted: true }));

  res.status(200).json(new ApiResponse(200, {
    books,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

module.exports = { toggleWishlist, getWishlist };
