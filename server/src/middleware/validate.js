const { body, param, validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

// Run validation and throw if errors
const runValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map((e) => e.msg).join(', ');
    throw new ApiError(400, messages);
  }
  next();
};

// Auth validations
const validateSendOtp = [
  body('phone').matches(/^\+\d{10,15}$/).withMessage('Valid phone in E.164 format required (e.g., +919876543210)'),
  runValidation,
];

const validateVerifyOtp = [
  body('phone').matches(/^\+\d{10,15}$/).withMessage('Valid phone required'),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('6-digit OTP required'),
  runValidation,
];

const validateAdminLogin = [
  body('email').isEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  runValidation,
];

// Book validations
const validateCreateBook = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('author').trim().notEmpty().withMessage('Author is required'),
  body('category').notEmpty().withMessage('Category is required'),
  runValidation,
];

// Review validation
const validateReview = [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1-5'),
  runValidation,
];

// Order validation
const validateCreateOrder = [
  body('bookId').notEmpty().withMessage('Book ID is required'),
  body('couponCode')
    .optional()
    .trim()
    .isLength({ min: 3, max: 20 })
    .withMessage('Coupon code must be between 3 and 20 characters'),
  runValidation,
];

const validatePaymentVerify = [
  body('razorpayOrderId').notEmpty().withMessage('Order ID required'),
  body('razorpayPaymentId').notEmpty().withMessage('Payment ID required'),
  body('razorpaySignature').notEmpty().withMessage('Signature required'),
  runValidation,
];

// AI validation
const validateAiAsk = [
  body('question').trim().notEmpty().isLength({ max: 1000 }).withMessage('Question required (max 1000 chars)'),
  runValidation,
];

// Note validation
const validateNote = [
  body('pageNumber').isInt({ min: 1 }).withMessage('Valid page number required'),
  body('content').trim().notEmpty().isLength({ max: 2000 }).withMessage('Content required (max 2000 chars)'),
  runValidation,
];

// ObjectId param validation (reusable for any route with :id, :bookId, etc.)
const mongoose = require('mongoose');
const validateObjectId = (...paramNames) => (req, res, next) => {
  for (const name of paramNames) {
    const value = req.params[name];
    if (value && !mongoose.Types.ObjectId.isValid(value)) {
      throw new ApiError(400, `Invalid ${name} format`);
    }
  }
  next();
};

module.exports = {
  validateSendOtp,
  validateVerifyOtp,
  validateAdminLogin,
  validateCreateBook,
  validateReview,
  validateCreateOrder,
  validatePaymentVerify,
  validateAiAsk,
  validateNote,
  validateObjectId,
};
