const ReadingSession = require('../models/ReadingSession');
const ReadingProgress = require('../models/ReadingProgress');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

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

  res.status(200).json(new ApiResponse(200, { session }, 'Session ended'));
});

// @desc    Heartbeat to keep session alive
// @route   PUT /api/analytics/session/:sessionId/heartbeat
const heartbeat = asyncHandler(async (req, res) => {
  const session = await ReadingSession.findOne({
    _id: req.params.sessionId,
    user: req.user.id,
    endedAt: null,
  });

  if (!session) {
    return res.status(200).json(new ApiResponse(200, { active: false }));
  }

  // Update duration
  session.durationSeconds = Math.round((new Date() - session.startedAt) / 1000);
  if (req.body.currentPage) {
    session.pagesViewed = [...new Set([...(session.pagesViewed || []), req.body.currentPage])];
  }
  await session.save();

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

module.exports = { startSession, endSession, heartbeat, getMyAnalytics };
