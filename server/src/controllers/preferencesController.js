const UserPreferences = require('../models/UserPreferences');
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

  const prefs = await UserPreferences.findOneAndUpdate(
    { user: req.user.id },
    { $set: updates },
    { returnDocument: 'after', upsert: true, runValidators: true }
  );

  res.status(200).json(new ApiResponse(200, prefs, 'Preferences updated'));
});

module.exports = { getPreferences, updatePreferences };
