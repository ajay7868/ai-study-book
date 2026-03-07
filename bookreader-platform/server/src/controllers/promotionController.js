const Promotion = require('../models/Promotion');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get vendor's promotions
// @route   GET /api/vendor/promotions
const getVendorPromotions = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 20));

  const promotions = await Promotion.find({ vendor: req.user.id })
    .populate('book', 'title author coverImage price')
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  const total = await Promotion.countDocuments({ vendor: req.user.id });

  res.status(200).json(new ApiResponse(200, { promotions, pagination: { page: pageNum, total } }));
});

// @desc    Create a promotion
// @route   POST /api/vendor/promotions
const createPromotion = asyncHandler(async (req, res) => {
  const { bookId, type, value, startDate, endDate, maxUses, title } = req.body;

  if (!bookId || !type || !value || !startDate || !endDate) {
    throw new ApiError(400, 'All required fields must be provided');
  }

  // Verify vendor owns the book
  const book = await Book.findOne({ _id: bookId, vendor: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found or not owned by you');

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (end <= start) throw new ApiError(400, 'End date must be after start date');

  // Validate discount value
  if (type === 'percentage' && (value <= 0 || value > 90)) {
    throw new ApiError(400, 'Percentage discount must be between 1 and 90');
  }
  if (type === 'fixed_amount' && value >= book.price) {
    throw new ApiError(400, 'Fixed discount cannot exceed book price');
  }

  // Check for overlapping active promotions on same book by this vendor
  const existing = await Promotion.findOne({
    vendor: req.user.id,
    book: bookId,
    isActive: true,
    startDate: { $lte: end },
    endDate: { $gte: start },
  });
  if (existing) throw new ApiError(400, 'An active promotion already exists for this book in the given period');

  const promotion = await Promotion.create({
    vendor: req.user.id,
    book: bookId,
    type,
    value,
    startDate: start,
    endDate: end,
    maxUses: maxUses || 0,
    title: title || '',
  });

  res.status(201).json(new ApiResponse(201, { promotion }, 'Promotion created'));
});

// @desc    Update a promotion
// @route   PUT /api/vendor/promotions/:id
const updatePromotion = asyncHandler(async (req, res) => {
  const promotion = await Promotion.findOne({ _id: req.params.id, vendor: req.user.id });
  if (!promotion) throw new ApiError(404, 'Promotion not found');

  const { isActive, endDate, title } = req.body;
  if (isActive !== undefined) promotion.isActive = isActive;
  if (endDate) promotion.endDate = new Date(endDate);
  if (title !== undefined) promotion.title = title;

  await promotion.save();

  res.status(200).json(new ApiResponse(200, { promotion }, 'Promotion updated'));
});

// @desc    Delete a promotion
// @route   DELETE /api/vendor/promotions/:id
const deletePromotion = asyncHandler(async (req, res) => {
  const promotion = await Promotion.findOneAndDelete({ _id: req.params.id, vendor: req.user.id });
  if (!promotion) throw new ApiError(404, 'Promotion not found');

  res.status(200).json(new ApiResponse(200, null, 'Promotion deleted'));
});

// @desc    Get active promotion for a book (public)
// @route   GET /api/promotions/book/:bookId
const getBookPromotion = asyncHandler(async (req, res) => {
  const now = new Date();
  const promotion = await Promotion.findOne({
    book: req.params.bookId,
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now },
    $or: [{ maxUses: 0 }, { $expr: { $lt: ['$currentUses', '$maxUses'] } }],
  });

  if (!promotion) {
    return res.status(200).json(new ApiResponse(200, { promotion: null }));
  }

  const book = await Book.findById(req.params.bookId).select('price');
  let discountedPrice = book.price;
  if (promotion.type === 'percentage') {
    discountedPrice = Math.round(book.price * (1 - promotion.value / 100));
  } else {
    discountedPrice = Math.max(0, book.price - promotion.value);
  }

  res.status(200).json(new ApiResponse(200, {
    promotion: {
      _id: promotion._id,
      type: promotion.type,
      value: promotion.value,
      title: promotion.title,
      endDate: promotion.endDate,
      discountedPrice,
      originalPrice: book.price,
    },
  }));
});

// Increment usage count when a promotion is applied to an order
const incrementPromotionUsage = async (promotionId) => {
  if (!promotionId) return;
  await Promotion.findByIdAndUpdate(promotionId, { $inc: { currentUses: 1 } });
};

module.exports = { getVendorPromotions, createPromotion, updatePromotion, deletePromotion, getBookPromotion, incrementPromotionUsage };
