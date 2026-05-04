const Coupon = require('../models/Coupon');
const ApiError = require('./ApiError');

const hasUserUsedCoupon = (coupon, userId) =>
  coupon.usedBy.some((usedById) => usedById.toString() === userId.toString());

const getDiscountAmount = (coupon, amount) => {
  if (coupon.discountType === 'flat') {
    return Math.min(amount, coupon.discountValue);
  }

  const rawDiscount = Math.round(amount * coupon.discountValue / 100);
  const cappedDiscount = coupon.maxDiscount
    ? Math.min(rawDiscount, coupon.maxDiscount)
    : rawDiscount;

  return Math.min(amount, cappedDiscount);
};

const validateCouponForAmount = async ({ code, amount, userId }) => {
  if (!code) {
    throw new ApiError(400, 'Coupon code is required');
  }

  const coupon = await Coupon.findOne({
    code: code.trim().toUpperCase(),
    isActive: true,
    expiresAt: { $gt: new Date() },
  });

  if (!coupon) {
    throw new ApiError(400, 'Invalid or expired coupon code');
  }

  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    throw new ApiError(400, 'Coupon usage limit reached');
  }

  if (hasUserUsedCoupon(coupon, userId)) {
    throw new ApiError(400, 'You have already used this coupon');
  }

  if (coupon.minOrderAmount > 0 && amount < coupon.minOrderAmount) {
    throw new ApiError(400, `Minimum order amount is ${coupon.minOrderAmount / 100} INR`);
  }

  const discountAmount = getDiscountAmount(coupon, amount);

  return {
    coupon,
    discountAmount,
    finalAmount: Math.max(0, amount - discountAmount),
  };
};

module.exports = {
  hasUserUsedCoupon,
  validateCouponForAmount,
};
