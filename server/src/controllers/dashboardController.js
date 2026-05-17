const Bookmark = require('../models/Bookmark');
const Highlight = require('../models/Highlight');
const Note = require('../models/Note');
const ReadingProgress = require('../models/ReadingProgress');
const User = require('../models/User');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const toPercent = (lastPageRead, totalPages) => {
  if (!totalPages || totalPages < 1) return 0;
  return Math.min(100, Math.round((lastPageRead / totalPages) * 100));
};

const serializeProgress = (progress) => {
  const book = progress.book;
  const slugOrId = book.slug || book._id.toString();

  return {
    _id: book._id,
    title: book.title,
    author: book.author,
    slug: book.slug,
    coverImage: book.coverImage,
    category: book.category,
    totalPages: book.totalPages,
    isFree: book.isFree,
    price: book.price,
    lastPageRead: progress.lastPageRead,
    totalPagesRead: progress.totalPagesRead,
    progress: toPercent(progress.lastPageRead, book.totalPages),
    lastReadAt: progress.lastReadAt,
    readHref: `/read/${slugOrId}`,
  };
};

// @desc    Get student exam-coach dashboard summary
// @route   GET /api/dashboard/student
const getStudentDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const [user, activeProgressList, completedBooks, bookmarkCount, noteCount, highlightCount] =
    await Promise.all([
      User.findById(userId).select('name phone readingStreak'),
      ReadingProgress.find({ user: userId, isCompleted: false })
        .populate({
          path: 'book',
          select: 'title author slug coverImage totalPages category isFree price isPublished',
          populate: { path: 'category', select: 'name slug' },
        })
        .sort({ lastReadAt: -1 }),
      ReadingProgress.countDocuments({ user: userId, isCompleted: true }),
      Bookmark.countDocuments({ user: userId }),
      Note.countDocuments({ user: userId }),
      Highlight.countDocuments({ user: userId }),
    ]);

  const eligibleProgress = activeProgressList.filter((progress) => (
    progress.book && progress.book.isPublished !== false
  ));

  const continueReading = eligibleProgress.slice(0, 4).map(serializeProgress);
  const pagesRead = eligibleProgress.reduce((sum, item) => sum + (item.totalPagesRead || 0), 0);
  const savedArtifacts = bookmarkCount + noteCount + highlightCount;
  const firstBook = continueReading[0];

  const nextAction = firstBook
    ? {
        type: 'continue-reading',
        label: `Continue ${firstBook.title}`,
        href: firstBook.readHref,
        bookId: firstBook._id,
        pageNumber: firstBook.lastPageRead,
      }
    : {
        type: 'browse',
        label: 'Find your first exam book',
        href: '/books',
      };

  res.status(200).json(
    new ApiResponse(200, {
      student: {
        name: user?.name || '',
        phone: user?.phone || '',
      },
      summary: {
        booksInProgress: eligibleProgress.length,
        completedBooks,
        pagesRead,
        savedArtifacts,
        currentStreak: user?.readingStreak?.current || 0,
        longestStreak: user?.readingStreak?.longest || 0,
      },
      continueReading,
      nextAction,
    })
  );
});

module.exports = { getStudentDashboard };
