const UserFeedback = require('../models/UserFeedback');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Submit product feedback
// @route   POST /api/feedback
const submitFeedback = asyncHandler(async (req, res) => {
  const { category, message, path } = req.body;
  if (!message || String(message).trim().length < 5) {
    throw new ApiError(400, 'Please share a little more detail in your feedback');
  }

  const feedback = await UserFeedback.create({
    user: req.user?.role === 'user' ? req.user.id : null,
    category: category || 'other',
    message,
    path: path || req.headers.referer || '',
    userAgent: req.headers['user-agent'] || '',
  });

  res.status(201).json(new ApiResponse(201, { feedbackId: feedback._id }, 'Thanks for the feedback'));
});

module.exports = { submitFeedback };
