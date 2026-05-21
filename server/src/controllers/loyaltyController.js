const LoyaltyEvent = require('../models/LoyaltyEvent');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPointsBalance } = require('../services/loyaltyService');

// @desc    Get current user's loyalty points summary
// @route   GET /api/loyalty/me
const getMyLoyalty = asyncHandler(async (req, res) => {
  const [balance, recent] = await Promise.all([
    getPointsBalance(req.user.id),
    LoyaltyEvent.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      points: balance,
      recentEvents: recent,
      redemptionStatus: 'coming_soon',
    })
  );
});

module.exports = { getMyLoyalty };
