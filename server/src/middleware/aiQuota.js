const AIUsage = require('../models/AIUsage');
const UserSubscription = require('../models/UserSubscription');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { AI, DISABLE_AI_QUOTA } = require('../utils/constants');

/**
 * Get today's date string in YYYY-MM-DD format (UTC).
 */
const getToday = () => new Date().toISOString().split('T')[0];

/**
 * Determine the user's AI tier based on subscription status and trial.
 *
 * Tiers:
 *  - FREE:       No active subscription and no trial
 *  - SUBSCRIBED: Active platform subscription
 *  - PREMIUM_AI: Future premium AI add-on (check for flag on subscription plan)
 *  - TRIAL:      Active trial period (gets SUBSCRIBED tier benefits)
 */
const getUserTier = async (userId) => {
  // Check for active trial first
  const user = await require('../models/User').findById(userId, 'trial').lean();
  
  if (user?.trial?.startDate && user?.trial?.endDate) {
    const now = new Date();
    if (now >= user.trial.startDate && now <= user.trial.endDate) {
      return 'SUBSCRIBED'; // Trial users get subscribed tier benefits
    }
  }

  const sub = await UserSubscription.findOne({
    user: userId,
    status: 'active',
    endDate: { $gt: new Date() },
  }).populate('plan', 'features').lean();

  if (!sub) return 'FREE';

  // Check if the plan has premium AI feature
  if (sub.plan?.features?.includes('premium_ai')) return 'PREMIUM_AI';

  return 'SUBSCRIBED';
};

/**
 * Get the current daily usage for a user.
 * Returns the usage doc (creates one if it doesn't exist).
 */
const getDailyUsage = async (userId) => {
  const today = getToday();
  return AIUsage.findOneAndUpdate(
    { user: userId, date: today },
    { $setOnInsert: { user: userId, date: today, requestCount: 0 } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
};

const consumeAiQuota = async (userId, feature) => {
  if (DISABLE_AI_QUOTA) return null;
  const today = getToday();
  const breakdownField = `breakdown.${feature}`;
  return AIUsage.findOneAndUpdate(
    { user: userId, date: today },
    {
      $inc: { requestCount: 1, [breakdownField]: 1 },
      $setOnInsert: { user: userId, date: today },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
};

/**
 * Middleware: Check AI quota before processing request.
 *
 * - Determines user tier (free / subscribed / premium)
 * - Checks daily request count against tier limit
 * - Checks if the requested feature is available for the tier
 * - Increments usage count after passing
 *
 * Usage: router.post('/ask', aiQuota('ask'), askQuestion)
 */
const UNLIMITED = 999999;

const aiQuota = (feature) => asyncHandler(async (req, res, next) => {
  const userId = req.user.id;

  if (DISABLE_AI_QUOTA) {
    req.aiQuota = {
      tier: 'PREMIUM_AI',
      used: 0,
      limit: UNLIMITED,
      remaining: UNLIMITED,
    };
    return next();
  }

  const tier = await getUserTier(userId);
  const dailyLimit = AI.QUOTA[tier];
  const allowedFeatures = AI.TIER_FEATURES[tier];

  // Check feature access
  if (allowedFeatures && !allowedFeatures.includes(feature)) {
    throw new ApiError(403, `${feature} is available for subscribed users. Upgrade to access this feature.`);
  }

  const usage = await getDailyUsage(userId);

  if (usage.requestCount >= dailyLimit) {
    const tierName = tier === 'FREE' ? 'free' : tier === 'SUBSCRIBED' ? 'subscribed' : 'premium';
    throw new ApiError(429, `Daily AI limit reached (${dailyLimit} requests for ${tierName} users). Resets at midnight UTC.`);
  }

  // Counted only after the model responds. See consumeAiQuota.
  req.aiFeature = feature;
  req.aiQuota = {
    tier,
    used: usage.requestCount,
    limit: dailyLimit,
    remaining: dailyLimit - usage.requestCount,
  };

  next();
});

/**
 * Get usage stats for a user (for the quota check endpoint).
 */
const getUsageStats = async (userId) => {
  if (DISABLE_AI_QUOTA) {
    return {
      tier: 'premium_ai',
      daily: {
        used: 0,
        limit: UNLIMITED,
        remaining: UNLIMITED,
        resetsAt: new Date(new Date().setUTCHours(24, 0, 0, 0)).toISOString(),
      },
      features: [...AI.TIER_FEATURES.PREMIUM_AI],
      breakdown: {},
    };
  }

  const tier = await getUserTier(userId);
  const usage = await getDailyUsage(userId);
  const dailyLimit = AI.QUOTA[tier];

  return {
    tier: tier.toLowerCase(),
    daily: {
      used: usage.requestCount,
      limit: dailyLimit,
      remaining: Math.max(0, dailyLimit - usage.requestCount),
      resetsAt: new Date(new Date().setUTCHours(24, 0, 0, 0)).toISOString(),
    },
    features: AI.TIER_FEATURES[tier],
    breakdown: usage.breakdown,
  };
};

module.exports = { aiQuota, getUsageStats, getUserTier, consumeAiQuota, getDailyUsage };
