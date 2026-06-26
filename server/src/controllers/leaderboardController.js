const ReadingSession = require('../models/ReadingSession');
const ReadingProgress = require('../models/ReadingProgress');
const User = require('../models/User');
const ChapterForum = require('../models/ChapterForum');
const Note = require('../models/Note');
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

/**
 * @desc    Get community contributors leaderboard
 * @route   GET /api/leaderboard/community
 * @access  Public
 */
const getCommunityLeaderboard = asyncHandler(async (req, res) => {
  const { period = 'month' } = req.query;

  let startDate;
  const now = new Date();

  if (period === 'week') {
    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (period === 'month') {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (period === 'all') {
    startDate = new Date(0); // Beginning of time
  } else {
    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  // Contributors ranked by forum activity (helpful answers + upvotes + shared notes)
  const contributors = await User.aggregate([
    {
      $lookup: {
        from: 'chapterforums',
        localField: '_id',
        foreignField: 'author',
        as: 'forumPosts',
        pipeline: [
          {
            $match: {
              createdAt: { $gte: startDate },
              status: 'active',
            },
          },
          {
            $group: {
              _id: null,
              totalPosts: { $sum: 1 },
              totalUpvotes: { $sum: '$upvotes.count' },
              acceptedAnswers: {
                $sum: {
                  $cond: ['$isAnswered', 1, 0],
                },
              },
            },
          },
        ],
      },
    },
    {
      $lookup: {
        from: 'notes',
        localField: '_id',
        foreignField: 'user',
        as: 'sharedNotes',
        pipeline: [
          {
            $match: {
              isShared: true,
              createdAt: { $gte: startDate },
            },
          },
          {
            $group: {
              _id: null,
              sharedCount: { $sum: 1 },
              noteUpvotes: { $sum: '$upvotes.count' },
            },
          },
        ],
      },
    },
    {
      $addFields: {
        forumStats: { $arrayElemAt: ['$forumPosts', 0] },
        noteStats: { $arrayElemAt: ['$sharedNotes', 0] },
      },
    },
    {
      $project: {
        _id: 1,
        name: { $ifNull: ['$name', 'Anonymous'] },
        phone: 1,
        earnedBadges: 1,
        contributionScore: {
          $add: [
            { $multiply: [{ $ifNull: ['$forumStats.totalUpvotes', 0] }, 3] }, // 3x weight
            { $multiply: [{ $ifNull: ['$forumStats.acceptedAnswers', 0] }, 10] }, // 10x weight
            { $multiply: [{ $ifNull: ['$forumStats.totalPosts', 0] }, 1] }, // 1x weight
            { $multiply: [{ $ifNull: ['$noteStats.noteUpvotes', 0] }, 2] }, // 2x weight
            { $multiply: [{ $ifNull: ['$noteStats.sharedCount', 0] }, 1] }, // 1x weight
          ],
        },
        forumContributions: {
          posts: { $ifNull: ['$forumStats.totalPosts', 0] },
          upvotes: { $ifNull: ['$forumStats.totalUpvotes', 0] },
          acceptedAnswers: { $ifNull: ['$forumStats.acceptedAnswers', 0] },
        },
        noteContributions: {
          shared: { $ifNull: ['$noteStats.sharedCount', 0] },
          upvotes: { $ifNull: ['$noteStats.noteUpvotes', 0] },
        },
      },
    },
    { $match: { contributionScore: { $gt: 0 } } }, // Only show active contributors
    { $sort: { contributionScore: -1 } },
    { $limit: 50 },
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      period,
      contributors,
      total: contributors.length,
    }, 'Community leaderboard retrieved')
  );
});

module.exports = { getLeaderboard, getCommunityLeaderboard };
