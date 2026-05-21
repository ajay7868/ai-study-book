const Bookmark = require('../models/Bookmark');
const Highlight = require('../models/Highlight');
const Note = require('../models/Note');
const ReadingProgress = require('../models/ReadingProgress');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get student dashboard summary
// @route   GET /api/dashboard/student
const getStudentDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const [inProgress, completed, bookmarksCount, notesCount, highlightsCount] = await Promise.all([
    ReadingProgress.find({ user: userId, isCompleted: false })
      .populate('book', 'title author slug totalPages coverImage isPublished')
      .sort({ lastReadAt: -1 })
      .limit(6),
    ReadingProgress.countDocuments({ user: userId, isCompleted: true }),
    Bookmark.countDocuments({ user: userId }),
    Note.countDocuments({ user: userId }),
    Highlight.countDocuments({ user: userId }),
  ]);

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
        readHref: `/read/${entry.book.slug}`,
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

  const pagesRead = inProgress.reduce((sum, item) => sum + (item.totalPagesRead || 0), 0);

  res.status(200).json(
    new ApiResponse(200, {
      summary: {
        booksInProgress: continueReading.length,
        completedBooks: completed,
        pagesRead,
        savedArtifacts: bookmarksCount + notesCount + highlightsCount,
      },
      continueReading,
      nextAction,
    })
  );
});

module.exports = { getStudentDashboard };
