const crypto = require('crypto');
const User = require('../models/User');
const Referral = require('../models/Referral');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get or generate referral code
// @route   GET /api/referrals/code
const getReferralCode = asyncHandler(async (req, res) => {
  let user = await User.findById(req.user.id);

  if (!user.referralCode) {
    user.referralCode = `SWP${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    await user.save();
  }

  res.status(200).json(new ApiResponse(200, {
    referralCode: user.referralCode,
    referralLink: `${process.env.CLIENT_URL || 'http://localhost:5173'}/login?ref=${user.referralCode}`,
  }));
});

// @desc    Get referral stats
// @route   GET /api/referrals/stats
const getReferralStats = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  const referrals = await Referral.find({ referrer: req.user.id })
    .populate('referee', 'name phone createdAt')
    .sort({ createdAt: -1 });

  res.status(200).json(new ApiResponse(200, {
    referralCode: user.referralCode,
    totalReferrals: user.referralCount,
    referrals,
  }));
});

// @desc    Apply referral code (called during signup)
// @route   POST /api/referrals/apply
const applyReferral = asyncHandler(async (req, res) => {
  const { referralCode, userId } = req.body;

  if (!referralCode || !userId) {
    return res.status(400).json(new ApiResponse(400, null, 'Missing data'));
  }

  const referrer = await User.findOne({ referralCode });
  if (!referrer) {
    return res.status(200).json(new ApiResponse(200, { applied: false }, 'Invalid referral code'));
  }

  if (referrer._id.toString() === userId) {
    return res.status(200).json(new ApiResponse(200, { applied: false }, 'Cannot refer yourself'));
  }

  // Check if already referred
  const existing = await Referral.findOne({ referee: userId });
  if (existing) {
    return res.status(200).json(new ApiResponse(200, { applied: false }, 'Already referred'));
  }

  await Referral.create({
    referrer: referrer._id,
    referee: userId,
    status: 'completed',
  });

  await User.findByIdAndUpdate(userId, { referredBy: referrer._id });
  await User.findByIdAndUpdate(referrer._id, { $inc: { referralCount: 1 } });

  res.status(200).json(new ApiResponse(200, { applied: true }, 'Referral applied'));
});

module.exports = { getReferralCode, getReferralStats, applyReferral };
