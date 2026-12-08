const UserPreferences = require('../models/UserPreferences');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get user preferences
// @route   GET /api/preferences
const getPreferences = asyncHandler(async (req, res) => {
  let prefs = await UserPreferences.findOne({ user: req.user.id });

  if (!prefs) {
    prefs = await UserPreferences.create({ user: req.user.id });
  }

  res.status(200).json(new ApiResponse(200, prefs));
});

// @desc    Update user preferences
// @route   PUT /api/preferences
const updatePreferences = asyncHandler(async (req, res) => {
  const allowedFields = [
    'readerTheme', 'fontSize', 'fontFamily', 'brightness',
    'ttsVoice', 'ttsSpeed', 'ttsLanguage', 'readingDirection',
  ];

  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (req.body.dailyPageTarget !== undefined) {
    const target = Number(req.body.dailyPageTarget);
    if (!Number.isInteger(target) || target < 1 || target > 100) {
      throw new ApiError(400, 'Daily page target must be a whole number from 1 to 100');
    }
    updates.dailyPageTarget = target;
  }

  if (req.body.examDate !== undefined) {
    if (req.body.examDate === null || req.body.examDate === '') {
      updates.examDate = null;
    } else {
      const parsed = new Date(req.body.examDate);
      if (Number.isNaN(parsed.getTime())) throw new ApiError(400, 'Exam date is invalid');
      updates.examDate = parsed;
    }
  }

  const prefs = await UserPreferences.findOneAndUpdate(
    { user: req.user.id },
    { $set: updates },
    { returnDocument: 'after', upsert: true, runValidators: true }
  );

  res.status(200).json(new ApiResponse(200, prefs, 'Preferences updated'));
});

module.exports = { getPreferences, updatePreferences };
