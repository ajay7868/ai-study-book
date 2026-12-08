const mongoose = require('mongoose');
const Bookmark = require('../models/Bookmark');
const Highlight = require('../models/Highlight');
const Note = require('../models/Note');
const ReadingProgress = require('../models/ReadingProgress');
const User = require('../models/User');
const UserPreferences = require('../models/UserPreferences');
const Book = require('../models/Book');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { listOpenRevisions, daysUntilExam } = require('../services/revisionQueue');
const { savedPagePayload } = require('./revisionController');

// @desc    Get student dashboard summary
// @route   GET /api/dashboard/student
const getStudentDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const publishedInProgress = [
    { $match: { user: userObjectId, isCompleted: false } },
    { $lookup: { from: 'books', localField: 'book', foreignField: '_id', as: 'book' } },
    { $unwind: '$book' },
    { $match: { 'book.isPublished': { $ne: false } } },
  ];

  const [inProgressCount, pagesAgg, inProgress, completed, bookmarksCount, notesCount, highlightsCount, user, revisionQueue, prefs] = await Promise.all([
    ReadingProgress.aggregate([...publishedInProgress, { $count: 'count' }]),
    ReadingProgress.aggregate([
      { $match: { user: userObjectId } },
      { $group: { _id: null, pages: { $sum: '$totalPagesRead' } } },
    ]),
    ReadingProgress.find({ user: userId, isCompleted: false })
      .populate('book', 'title author slug totalPages coverImage isPublished')
      .sort({ lastReadAt: -1 })
      .limit(6),
    ReadingProgress.countDocuments({ user: userId, isCompleted: true }),
    Bookmark.countDocuments({ user: userId }),
    Note.countDocuments({ user: userId }),
    Highlight.countDocuments({ user: userId }),
    User.findById(userId).select('name readingStreak'),
    listOpenRevisions(userId),
    UserPreferences.findOne({ user: userId }).select('examDate dailyPageTarget savedPageBook savedPageNumber'),
  ]);

  let savedPage = null;
  if (prefs?.savedPageBook && prefs.savedPageNumber) {
    const savedBook = await Book.findById(prefs.savedPageBook).select('title slug isPublished');
    if (savedBook && savedBook.isPublished !== false) {
      savedPage = savedPagePayload(savedBook, prefs.savedPageNumber);
    }
  }

  const continueReading = inProgress
    .filter((entry) => entry.book && entry.book.isPublished !== false)
    .map((entry) => {
      const totalPages = Math.max(entry.book.totalPages || 1, 1);
      const progress = Math.min(100, Math.round((entry.lastPageRead / totalPages) * 100));
      return {
        id: entry.book._id,
        title: entry.book.title,
        author: entry.book.author,
        coverImage: entry.book.coverImage || '',
        totalPages,
        lastPageRead: entry.lastPageRead,
        progress,
        lastReadAt: entry.lastReadAt,
        readHref: `/read/${entry.book.slug}?page=${entry.lastPageRead}`,
      };
    });

  const nextAction = continueReading.length > 0
    ? {
      type: 'continue-reading',
      title: 'Continue where you left off',
      href: continueReading[0].readHref,
    }
    : {
      type: 'browse',
      title: 'Pick your next book',
      href: '/books',
    };

  const pagesRead = pagesAgg[0]?.pages || 0;

  res.status(200).json(
    new ApiResponse(200, {
      student: { name: user?.name || '' },
      summary: {
        booksInProgress: inProgressCount[0]?.count || 0,
        completedBooks: completed,
        pagesRead,
        savedArtifacts: bookmarksCount + notesCount + highlightsCount,
        currentStreak: user?.readingStreak?.current || 0,
      },
      continueReading,
      nextAction,
      revisionQueue,
      studyPlan: {
        examDate: prefs?.examDate || null,
        dailyPageTarget: prefs?.dailyPageTarget || null,
        daysUntilExam: daysUntilExam(prefs?.examDate),
      },
      savedPage,
    })
  );
});

module.exports = { getStudentDashboard };
