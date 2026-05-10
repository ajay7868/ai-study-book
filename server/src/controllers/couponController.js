const Coupon = require('../models/Coupon');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { validateCouponForAmount } = require('../utils/couponValidation');

// @desc    Validate a coupon code
// @route   POST /api/coupons/validate
const validateCoupon = asyncHandler(async (req, res) => {
  const { code, bookId } = req.body;

  if (!code) throw new ApiError(400, 'Coupon code is required');

  let discountAmount = 0;
  let finalAmount = null;
  let coupon;

  if (bookId) {
    const book = await Book.findById(bookId);
    if (!book) throw new ApiError(404, 'Book not found');

    const result = await validateCouponForAmount({
      code,
      amount: book.price,
      userId: req.user.id,
    });

    coupon = result.coupon;
    discountAmount = result.discountAmount;
    finalAmount = result.finalAmount;
  } else {
    coupon = await Coupon.findOne({
      code: code.trim().toUpperCase(),
      isActive: true,
      expiresAt: { $gt: new Date() },
    });

    if (!coupon) throw new ApiError(400, 'Invalid or expired coupon code');
  }

  res.status(200).json(new ApiResponse(200, {
    couponId: coupon._id,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountAmount,
    finalAmount,
    valid: true,
  }, 'Coupon is valid'));
});

// Admin CRUD
const getAdminCoupons = asyncHandler(async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 });
  res.status(200).json(new ApiResponse(200, { coupons }));
});

const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.create(req.body);
  res.status(201).json(new ApiResponse(201, { coupon }, 'Coupon created'));
});

const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  res.status(200).json(new ApiResponse(200, { coupon }, 'Coupon updated'));
});

const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, { isActive: false }, { returnDocument: 'after' });
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  res.status(200).json(new ApiResponse(200, null, 'Coupon deactivated'));
});

module.exports = { validateCoupon, getAdminCoupons, createCoupon, updateCoupon, deleteCoupon };
