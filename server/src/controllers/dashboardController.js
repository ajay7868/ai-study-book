const mongoose = require('mongoose');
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

const toObjectId = (id) => new mongoose.Types.ObjectId(id.toString());

const eligibleUserBookStages = (userId, filters = {}) => [
  { $match: { user: toObjectId(userId), ...filters } },
  {
    $lookup: {
      from: 'books',
      localField: 'book',
      foreignField: '_id',
      as: 'book',
    },
  },
  { $unwind: '$book' },
  { $match: { 'book.isPublished': { $ne: false } } },
  {
    $lookup: {
      from: 'useruniversities',
      let: {
        universityId: '$book.university',
        progressUserId: '$user',
      },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ['$user', '$$progressUserId'] },
                { $eq: ['$university', '$$universityId'] },
              ],
            },
          },
        },
        { $limit: 1 },
      ],
      as: 'universityMembership',
    },
  },
  {
    $match: {
      $or: [
        { 'book.visibility': { $ne: 'private' } },
        { 'book.university': { $exists: false } },
        { 'book.university': null },
        { 'universityMembership.0': { $exists: true } },
      ],
    },
  },
];

const countEligibleUserBookRecords = (Model, userId, filters = {}) => Model.aggregate([
  ...eligibleUserBookStages(userId, filters),
  { $count: 'count' },
]);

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

  const eligibleActiveProgressStages = eligibleUserBookStages(userId, { isCompleted: false });

  const [
    user,
    summaryStats,
    continueReadingProgress,
    completedBookStats,
    bookmarkStats,
    noteStats,
    highlightStats,
  ] =
    await Promise.all([
      User.findById(userId).select('name phone readingStreak'),
      ReadingProgress.aggregate([
        ...eligibleActiveProgressStages,
        {
          $group: {
            _id: null,
            booksInProgress: { $sum: 1 },
            pagesRead: { $sum: { $ifNull: ['$totalPagesRead', 0] } },
          },
        },
      ]),
      ReadingProgress.aggregate([
        ...eligibleActiveProgressStages,
        { $sort: { lastReadAt: -1 } },
        { $limit: 4 },
        {
          $lookup: {
            from: 'categories',
            localField: 'book.category',
            foreignField: '_id',
            as: 'categoryDoc',
          },
        },
        { $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true } },
        {
          $set: {
            'book.category': '$categoryDoc',
          },
        },
        {
          $project: {
            universityMembership: 0,
            categoryDoc: 0,
            'book.description': 0,
            'book.pdfFile': 0,
            'book.pdfStorageKey': 0,
            'book.previewPages': 0,
            'book.averageRating': 0,
            'book.totalReviews': 0,
            'book.createdAt': 0,
            'book.updatedAt': 0,
          },
        },
      ]),
      countEligibleUserBookRecords(ReadingProgress, userId, { isCompleted: true }),
      countEligibleUserBookRecords(Bookmark, userId),
      countEligibleUserBookRecords(Note, userId),
      countEligibleUserBookRecords(Highlight, userId),
    ]);

  const summary = summaryStats[0] || { booksInProgress: 0, pagesRead: 0 };
  const continueReading = continueReadingProgress.map(serializeProgress);
  const completedBooks = completedBookStats[0]?.count || 0;
  const bookmarkCount = bookmarkStats[0]?.count || 0;
  const noteCount = noteStats[0]?.count || 0;
  const highlightCount = highlightStats[0]?.count || 0;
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
        booksInProgress: summary.booksInProgress,
        completedBooks,
        pagesRead: summary.pagesRead,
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
