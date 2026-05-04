const ReadingSession = require('../models/ReadingSession');
const ReadingProgress = require('../models/ReadingProgress');
const User = require('../models/User');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get weekly leaderboard
// @route   GET /api/leaderboard
const getLeaderboard = asyncHandler(async (req, res) => {
  const { period = 'week' } = req.query;

  let startDate;
  const now = new Date();

  if (period === 'week') {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (period === 'month') {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  } else {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }

  // Top readers by reading time
  const topReaders = await ReadingSession.aggregate([
    { $match: { startedAt: { $gte: startDate } } },
    {
      $group: {
        _id: '$user',
        totalSeconds: { $sum: '$durationSeconds' },
        sessionsCount: { $sum: 1 },
        uniqueBooks: { $addToSet: '$book' },
      },
    },
    { $sort: { totalSeconds: -1 } },
    { $limit: 20 },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $project: {
        _id: 0,
        userId: '$_id',
        name: { $ifNull: ['$user.name', 'Anonymous'] },
        totalMinutes: { $round: [{ $divide: ['$totalSeconds', 60] }, 0] },
        sessionsCount: 1,
        booksCount: { $size: '$uniqueBooks' },
        streak: { $ifNull: ['$user.readingStreak.current', 0] },
      },
    },
  ]);

  // Top completers
  const topCompleters = await ReadingProgress.aggregate([
    { $match: { isCompleted: true, updatedAt: { $gte: startDate } } },
    {
      $group: {
        _id: '$user',
        booksCompleted: { $sum: 1 },
      },
    },
    { $sort: { booksCompleted: -1 } },
    { $limit: 10 },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $project: {
        _id: 0,
        userId: '$_id',
        name: { $ifNull: ['$user.name', 'Anonymous'] },
        booksCompleted: 1,
      },
    },
  ]);

  res.status(200).json(new ApiResponse(200, {
    period,
    topReaders,
    topCompleters,
  }));
});

module.exports = { getLeaderboard };
