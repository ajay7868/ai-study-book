const User = require('../models/User');
const Badge = require('../models/Badge');
const ReadingProgress = require('../models/ReadingProgress');
const ReadingSession = require('../models/ReadingSession');
const Review = require('../models/Review');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get streak info
// @route   GET /api/gamification/streak
const getStreak = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('readingStreak');

  res.status(200).json(new ApiResponse(200, {
    currentStreak: user.readingStreak?.current || 0,
    longestStreak: user.readingStreak?.longest || 0,
    lastReadDate: user.readingStreak?.lastReadDate,
  }));
});

// @desc    Get badges
// @route   GET /api/gamification/badges
const getBadges = asyncHandler(async (req, res) => {
  const [allBadges, user] = await Promise.all([
    Badge.find().sort({ sortOrder: 1 }),
    User.findById(req.user.id).select('earnedBadges').populate('earnedBadges.badge'),
  ]);

  const earnedIds = new Set(user.earnedBadges.map((eb) => eb.badge?._id?.toString()));

  const badges = allBadges.map((badge) => ({
    ...badge.toObject(),
    earned: earnedIds.has(badge._id.toString()),
    earnedAt: user.earnedBadges.find((eb) => eb.badge?._id?.toString() === badge._id.toString())?.earnedAt,
  }));

  res.status(200).json(new ApiResponse(200, { badges }));
});

// @desc    Update streak (called internally after reading session)
// shortcut: the day boundary is the server clock. Set the EC2 timezone to Asia/Kolkata.
const updateStreak = async (userId) => {
  const user = await User.findById(userId);
  if (!user) return;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lastRead = user.readingStreak?.lastReadDate;

  if (lastRead) {
    const lastDate = new Date(lastRead);
    lastDate.setHours(0, 0, 0, 0);

    const diffDays = Math.round((today - lastDate) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      // Same day, no change
      return;
    } else if (diffDays === 1) {
      // Consecutive day
      user.readingStreak.current += 1;
    } else {
      // Streak broken
      user.readingStreak.current = 1;
    }
  } else {
    user.readingStreak.current = 1;
  }

  user.readingStreak.lastReadDate = new Date();
  if (user.readingStreak.current > user.readingStreak.longest) {
    user.readingStreak.longest = user.readingStreak.current;
  }

  await user.save();
};

// @desc    Check and award badges
const checkBadges = async (userId) => {
  const [user, allBadges] = await Promise.all([
    User.findById(userId),
    Badge.find(),
  ]);

  if (!user || allBadges.length === 0) return;

  const earnedIds = new Set(user.earnedBadges.map((eb) => eb.badge.toString()));

  // Get user stats
  const [booksCompleted, totalSessions, reviewCount] = await Promise.all([
    ReadingProgress.countDocuments({ user: userId, isCompleted: true }),
    ReadingSession.aggregate([
      { $match: { user: userId } },
      { $group: { _id: null, total: { $sum: '$durationSeconds' } } },
    ]),
    Review.countDocuments({ user: userId }),
  ]);

  const totalHours = (totalSessions[0]?.total || 0) / 3600;
  const currentStreak = user.readingStreak?.current || 0;

  const statsMap = {
    books_completed: booksCompleted,
    reading_streak: currentStreak,
    reading_hours: totalHours,
    reviews_written: reviewCount,
  };

  const newBadges = [];

  for (const badge of allBadges) {
    if (earnedIds.has(badge._id.toString())) continue;

    const userValue = statsMap[badge.criteriaType] || 0;
    if (userValue >= badge.criteriaThreshold) {
      newBadges.push({ badge: badge._id, earnedAt: new Date() });
    }
  }

  if (newBadges.length > 0) {
    await User.findByIdAndUpdate(userId, {
      $push: { earnedBadges: { $each: newBadges } },
    });
  }
};

module.exports = { getStreak, getBadges, updateStreak, checkBadges };
