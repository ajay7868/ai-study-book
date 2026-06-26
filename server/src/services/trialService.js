const User = require('../models/User');
const ApiError = require('../utils/ApiError');

/**
 * Initialize a 7-day free trial for a new user
 * @param {string} userId - User ID
 * @returns {object} Trial info
 */
const initiateTrial = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  // Check if user already used trial
  if (user.trial.hasUsedTrial) {
    throw new ApiError(400, 'You have already used your free trial');
  }

  const now = new Date();
  const endDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    {
      'trial.hasUsedTrial': true,
      'trial.startDate': now,
      'trial.endDate': endDate,
    },
    { new: true }
  );

  return {
    trialActive: true,
    startDate: now,
    endDate: endDate,
    daysRemaining: 7,
  };
};

/**
 * Get trial info for a user
 * @param {string} userId - User ID
 * @returns {object} Trial info
 */
const getTrialInfo = async (userId) => {
  const user = await User.findById(userId, 'trial').lean();
  if (!user) throw new ApiError(404, 'User not found');

  const now = new Date();
  let isActive = false;
  let daysRemaining = 0;

  if (user.trial.startDate && user.trial.endDate) {
    isActive = now >= user.trial.startDate && now <= user.trial.endDate;
    if (isActive) {
      daysRemaining = Math.ceil((user.trial.endDate - now) / (24 * 60 * 60 * 1000));
    }
  }

  return {
    hasUsedTrial: user.trial.hasUsedTrial,
    isActive,
    startDate: user.trial.startDate,
    endDate: user.trial.endDate,
    daysRemaining: Math.max(0, daysRemaining),
  };
};

module.exports = {
  initiateTrial,
  getTrialInfo,
};
