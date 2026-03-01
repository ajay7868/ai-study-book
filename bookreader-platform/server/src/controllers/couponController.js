const Coupon = require('../models/Coupon');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Validate a coupon code
// @route   POST /api/coupons/validate
const validateCoupon = asyncHandler(async (req, res) => {
  const { code, bookId } = req.body;

  if (!code) throw new ApiError(400, 'Coupon code is required');

  const coupon = await Coupon.findOne({
    code: code.toUpperCase(),
    isActive: true,
    expiresAt: { $gt: new Date() },
  });

  if (!coupon) throw new ApiError(400, 'Invalid or expired coupon code');

  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    throw new ApiError(400, 'Coupon usage limit reached');
  }

  if (coupon.usedBy.includes(req.user.id)) {
    throw new ApiError(400, 'You have already used this coupon');
  }

  // Get book price to calculate discount
  let discountAmount = 0;
  if (bookId) {
    const book = await Book.findById(bookId);
    if (book) {
      if (coupon.minOrderAmount > 0 && book.price < coupon.minOrderAmount) {
        throw new ApiError(400, `Minimum order amount is ${coupon.minOrderAmount / 100} INR`);
      }

      if (coupon.discountType === 'flat') {
        discountAmount = coupon.discountValue;
      } else {
        discountAmount = Math.round(book.price * coupon.discountValue / 100);
        if (coupon.maxDiscount) {
          discountAmount = Math.min(discountAmount, coupon.maxDiscount);
        }
      }
    }
  }

  res.status(200).json(new ApiResponse(200, {
    couponId: coupon._id,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountAmount,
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
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  res.status(200).json(new ApiResponse(200, { coupon }, 'Coupon updated'));
});

const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  res.status(200).json(new ApiResponse(200, null, 'Coupon deactivated'));
});

module.exports = { validateCoupon, getAdminCoupons, createCoupon, updateCoupon, deleteCoupon };
