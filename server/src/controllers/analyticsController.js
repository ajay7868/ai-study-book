const ReadingSession = require('../models/ReadingSession');
const ReadingProgress = require('../models/ReadingProgress');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { awardPoints } = require('../services/loyaltyService');

// @desc    Start a reading session
// @route   POST /api/analytics/session/start
const startSession = asyncHandler(async (req, res) => {
  const { bookId } = req.body;

  if (!bookId) {
    throw new ApiError(400, 'Book ID is required');
  }

  const session = await ReadingSession.create({
    user: req.user.id,
    book: bookId,
    startedAt: new Date(),
  });

  res.status(201).json(new ApiResponse(201, { sessionId: session._id }));
});

// @desc    End a reading session
// @route   PUT /api/analytics/session/:sessionId/end
const endSession = asyncHandler(async (req, res) => {
  const { pagesViewed } = req.body;

  const session = await ReadingSession.findOne({
    _id: req.params.sessionId,
    user: req.user.id,
    endedAt: null,
  });

  if (!session) {
    throw new ApiError(404, 'Active session not found');
  }

  session.endedAt = new Date();
  session.durationSeconds = Math.round((session.endedAt - session.startedAt) / 1000);
  if (pagesViewed && Array.isArray(pagesViewed)) {
    session.pagesViewed = [...new Set(pagesViewed)];
  }
  await session.save();

  const minSeconds = Math.max(60, parseInt(process.env.LOYALTY_MIN_READING_SECONDS || '300', 10));
  if (session.durationSeconds >= minSeconds) {
    const pointsPerMinute = Math.max(1, parseInt(process.env.LOYALTY_POINTS_PER_READING_MINUTE || '1', 10));
    const maxPerSession = Math.max(5, parseInt(process.env.LOYALTY_MAX_READING_SESSION_POINTS || '40', 10));
    const earned = Math.min(maxPerSession, Math.floor(session.durationSeconds / 60) * pointsPerMinute);
    await awardPoints({
      userId: req.user.id,
      source: 'reading_minutes',
      points: earned,
      metadata: { sessionId: session._id, bookId: session.book, durationSeconds: session.durationSeconds },
    });
  }

  res.status(200).json(new ApiResponse(200, { session }, 'Session ended'));
});

// @desc    Heartbeat to keep session alive
// @route   PUT /api/analytics/session/:sessionId/heartbeat
const heartbeat = asyncHandler(async (req, res) => {
  // Atomic pipeline update avoids VersionError when multiple heartbeats overlap (read-modify-save races).
  const $set = {
    durationSeconds: {
      $round: [{ $divide: [{ $subtract: ['$$NOW', '$startedAt'] }, 1000] }, 0],
    },
    updatedAt: '$$NOW',
  };

  const currentPage = req.body.currentPage;
  if (currentPage != null && currentPage !== '') {
    const p = Number(currentPage);
    if (!Number.isNaN(p)) {
      $set.pagesViewed = { $setUnion: [{ $ifNull: ['$pagesViewed', []] }, [p]] };
    }
  }

  const updated = await ReadingSession.findOneAndUpdate(
    {
      _id: req.params.sessionId,
      user: req.user.id,
      endedAt: null,
    },
    [{ $set }],
    { returnDocument: 'after', updatePipeline: true }
  );

  if (!updated) {
    return res.status(200).json(new ApiResponse(200, { active: false }));
  }

  res.status(200).json(new ApiResponse(200, { active: true }));
});

// @desc    Get user reading analytics
// @route   GET /api/analytics/me
const getMyAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const [totalTimeResult, booksCompleted, totalSessions, recentSessions] = await Promise.all([
    ReadingSession.aggregate([
      { $match: { user: userId } },
      { $group: { _id: null, total: { $sum: '$durationSeconds' } } },
    ]),
    ReadingProgress.countDocuments({ user: userId, isCompleted: true }),
    ReadingSession.countDocuments({ user: userId }),
    ReadingSession.find({ user: userId, endedAt: { $ne: null } })
      .populate('book', 'title author coverImage')
      .sort({ endedAt: -1 })
      .limit(10),
  ]);

  // Total unique pages read
  const pagesResult = await ReadingSession.aggregate([
    { $match: { user: userId } },
    { $unwind: '$pagesViewed' },
    { $group: { _id: { book: '$book', page: '$pagesViewed' } } },
    { $count: 'total' },
  ]);

  const totalReadingSeconds = totalTimeResult[0]?.total || 0;
  const totalPagesRead = pagesResult[0]?.total || 0;
  const totalHours = Math.round((totalReadingSeconds / 3600) * 10) / 10;

  res.status(200).json(
    new ApiResponse(200, {
      stats: {
        totalReadingHours: totalHours,
        totalReadingMinutes: Math.round(totalReadingSeconds / 60),
        booksCompleted,
        totalPagesRead,
        totalSessions,
      },
      recentSessions,
    })
  );
});

// @desc    Get user's reading speed for a specific book
// @route   GET /api/analytics/reading-speed/:bookId
const getReadingSpeed = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const userId = req.user.id;

  const mongoose = require('mongoose');
  const bookObjectId = new mongoose.Types.ObjectId(bookId);

  // Aggregate completed sessions for this user+book
  const result = await ReadingSession.aggregate([
    {
      $match: {
        user: userId,
        book: bookObjectId,
        endedAt: { $ne: null },
        durationSeconds: { $gt: 0 },
      },
    },
    {
      $project: {
        durationSeconds: 1,
        uniquePages: { $size: { $ifNull: ['$pagesViewed', []] } },
      },
    },
    {
      $match: { uniquePages: { $gt: 0 } },
    },
    {
      $group: {
        _id: null,
        totalDuration: { $sum: '$durationSeconds' },
        totalPages: { $sum: '$uniquePages' },
        sessionCount: { $sum: 1 },
      },
    },
  ]);

  if (!result.length || result[0].totalPages === 0) {
    return res.status(200).json(
      new ApiResponse(200, {
        avgSecondsPerPage: null,
        totalSessionsAnalyzed: 0,
        hasData: false,
      })
    );
  }

  const { totalDuration, totalPages, sessionCount } = result[0];
  const avgSecondsPerPage = Math.round(totalDuration / totalPages);

  res.status(200).json(
    new ApiResponse(200, {
      avgSecondsPerPage,
      totalSessionsAnalyzed: sessionCount,
      hasData: true,
    })
  );
});

// @desc    Get genre taste profile
// @route   GET /api/analytics/taste-profile
const getTasteProfile = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const mongoose = require('mongoose');

  const profile = await ReadingProgress.aggregate([
    { $match: { user: userId } },
    { $lookup: {
      from: 'books',
      localField: 'book',
      foreignField: '_id',
      as: 'bookData',
    }},
    { $unwind: '$bookData' },
    { $lookup: {
      from: 'categories',
      localField: 'bookData.category',
      foreignField: '_id',
      as: 'categoryData',
    }},
    { $unwind: { path: '$categoryData', preserveNullAndEmptyArrays: true } },
    { $group: {
      _id: '$categoryData._id',
      category: { $first: '$categoryData.name' },
      bookCount: { $sum: 1 },
      totalPagesRead: { $sum: '$totalPagesRead' },
      completedCount: { $sum: { $cond: ['$isCompleted', 1, 0] } },
    }},
    { $sort: { bookCount: -1 } },
  ]);

  const totalBooks = profile.reduce((acc, p) => acc + p.bookCount, 0);
  const data = profile
    .filter((p) => p.category)
    .map((p) => ({
      category: p.category,
      bookCount: p.bookCount,
      percentage: totalBooks > 0 ? Math.round((p.bookCount / totalBooks) * 100) : 0,
      pagesRead: p.totalPagesRead,
      completed: p.completedCount,
    }));

  res.status(200).json(new ApiResponse(200, { profile: data, totalBooks }));
});

// @desc    Get reading heatmap (hour x day-of-week)
// @route   GET /api/analytics/heatmap
const getHeatmap = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const data = await ReadingSession.aggregate([
    { $match: { user: userId, startedAt: { $ne: null } } },
    { $project: {
      dayOfWeek: { $dayOfWeek: '$startedAt' }, // 1=Sun, 7=Sat
      hour: { $hour: '$startedAt' },
      minutes: { $divide: ['$durationSeconds', 60] },
    }},
    { $group: {
      _id: { day: '$dayOfWeek', hour: '$hour' },
      totalMinutes: { $sum: '$minutes' },
      sessionCount: { $sum: 1 },
    }},
    { $sort: { '_id.day': 1, '_id.hour': 1 } },
  ]);

  const heatmap = data.map((d) => ({
    day: d._id.day - 1, // 0=Sun, 6=Sat
    hour: d._id.hour,
    minutes: Math.round(d.totalMinutes),
    sessions: d.sessionCount,
  }));

  res.status(200).json(new ApiResponse(200, { heatmap }));
});

// @desc    Get reading calendar (daily minutes)
// @route   GET /api/analytics/calendar
const getCalendar = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { months = 3 } = req.query;
  const monthsNum = Math.min(12, Math.max(1, parseInt(months) || 3));

  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - monthsNum);

  const data = await ReadingSession.aggregate([
    { $match: {
      user: userId,
      startedAt: { $gte: startDate },
    }},
    { $project: {
      date: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt' } },
      minutes: { $divide: ['$durationSeconds', 60] },
    }},
    { $group: {
      _id: '$date',
      totalMinutes: { $sum: '$minutes' },
      sessions: { $sum: 1 },
    }},
    { $sort: { _id: 1 } },
  ]);

  const calendar = data.map((d) => ({
    date: d._id,
    minutes: Math.round(d.totalMinutes),
    sessions: d.sessions,
  }));

  res.status(200).json(new ApiResponse(200, { calendar }));
});

module.exports = { startSession, endSession, heartbeat, getMyAnalytics, getReadingSpeed, getTasteProfile, getHeatmap, getCalendar };
