const LoyaltyEvent = require('../models/LoyaltyEvent');

const DAILY_CAP = Math.max(1, parseInt(process.env.LOYALTY_DAILY_CAP || '120', 10));
const SOURCE_POINTS = {
  note_created: Math.max(1, parseInt(process.env.LOYALTY_POINTS_NOTE || '3', 10)),
  bookmark_created: Math.max(1, parseInt(process.env.LOYALTY_POINTS_BOOKMARK || '2', 10)),
  highlight_created: Math.max(1, parseInt(process.env.LOYALTY_POINTS_HIGHLIGHT || '2', 10)),
  challenge_completed: Math.max(1, parseInt(process.env.LOYALTY_POINTS_CHALLENGE || '15', 10)),
  quiz_correct_answer: Math.max(1, parseInt(process.env.LOYALTY_POINTS_PER_CORRECT_QUIZ || '2', 10)),
};

const getDayBounds = (date = new Date()) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  return { start, end };
};

const getPointsBalance = async (userId) => {
  const result = await LoyaltyEvent.aggregate([
    { $match: { user: userId } },
    { $group: { _id: null, points: { $sum: '$points' } } },
  ]);
  return result[0]?.points || 0;
};

const awardPoints = async ({
  userId,
  source,
  points,
  metadata = {},
  at = new Date(),
}) => {
  const rawPoints = Number.isFinite(points) ? points : SOURCE_POINTS[source];
  const intended = Math.max(0, parseInt(rawPoints || 0, 10));
  if (intended < 1) return { awarded: 0, reason: 'no_points' };

  const { start, end } = getDayBounds(at);
  const todayResult = await LoyaltyEvent.aggregate([
    { $match: { user: userId, createdAt: { $gte: start, $lt: end } } },
    { $group: { _id: null, total: { $sum: '$points' } } },
  ]);
  const earnedToday = todayResult[0]?.total || 0;

  if (earnedToday >= DAILY_CAP) {
    return { awarded: 0, reason: 'daily_cap_reached', cap: DAILY_CAP, earnedToday };
  }

  const allowed = Math.max(0, DAILY_CAP - earnedToday);
  const awarded = Math.min(intended, allowed);
  if (awarded < 1) {
    return { awarded: 0, reason: 'daily_cap_reached', cap: DAILY_CAP, earnedToday };
  }

  const event = await LoyaltyEvent.create({
    user: userId,
    source,
    points: awarded,
    metadata,
  });

  return { awarded, event };
};

module.exports = { awardPoints, getPointsBalance };
