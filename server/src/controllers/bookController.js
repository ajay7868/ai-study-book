const mongoose = require('mongoose');
const Book = require('../models/Book');
const Category = require('../models/Category');
const Favorite = require('../models/Favorite');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPageCount, clearRenderCache } = require('../services/pdfService');
const { scheduleBookTextIndex } = require('../services/bookTextIndexService');
const {
  storeUploadedBookFiles,
  commitUploadedBookFiles,
  deletePdfFiles,
  deleteCoverFiles,
} = require('../services/bookAssetService');
const { cleanupDeletedBook } = require('../services/bookCleanupService');
const { findBookBySlugOrId } = require('../utils/findBook');
const { cleanupUploadedFiles } = require('../middleware/uploadMiddleware');

// @desc    Get all books (with pagination, search, filter)
// @route   GET /api/books
const getBooks = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 12,
    category,
    search,
    isFree,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = { isPublished: true };

  // Exclude private books from public listing
  filter.$or = [
    { visibility: { $ne: 'private' } },
    { visibility: { $exists: false } },
  ];

  if (category) {
    if (/^[0-9a-fA-F]{24}$/.test(category) && mongoose.Types.ObjectId.isValid(category)) {
      filter.category = category;
    } else {
      const categoryDoc = await Category.findOne({ slug: category, isActive: true }).select('_id').lean();
      filter.category = categoryDoc?._id || null;
    }
  }
  if (isFree !== undefined) {
    filter.isFree = isFree === 'true';
  }
  if (search && String(search).trim()) {
    // Quote the whole query so hyphenated text is one phrase. Unquoted $text ORs
    // tokens, so "zzzz-no-such-book-audit" matched any book whose title contains "book".
    const phrase = String(search).trim().replace(/"/g, '');
    if (phrase) filter.$text = { $search: `"${phrase}"` };
  }

  const [books, total] = await Promise.all([
    Book.find(filter)
      .populate('category', 'name slug')
      .select('-pdfFile')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Book.countDocuments(filter),
  ]);

  // Add user-specific flags if authenticated
  let booksWithFlags = books.map((b) => b.toObject());

  if (req.user && req.user.role === 'user') {
    const user = await User.findById(req.user.id);
    const favoriteBookIds = await Favorite.find({ user: req.user.id }).distinct('book');

    booksWithFlags = booksWithFlags.map((book) => ({
      ...book,
      isFavorited: favoriteBookIds.some((fid) => fid.toString() === book._id.toString()),
      isPurchased: user.purchasedBooks.some((pid) => pid.toString() === book._id.toString()),
    }));
  }

  res.status(200).json(
    new ApiResponse(200, {
      books: booksWithFlags,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    })
  );
});

// @desc    Get book by slug or ID
// @route   GET /api/books/:slugOrId
const getBookById = asyncHandler(async (req, res) => {
  let book = await findBookBySlugOrId(req.params.id);

  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  // Block access to private books for non-enrolled users
  if (book.visibility === 'private' && book.university) {
    if (!req.user || req.user.role !== 'user') {
      if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'superadmin')) {
        throw new ApiError(403, 'This book is only available to enrolled university students');
      }
    } else {
      const UserUniversity = require('../models/UserUniversity');
      const enrolled = await UserUniversity.findOne({
        user: req.user.id,
        university: book.university,
      });
      if (!enrolled) {
        throw new ApiError(403, 'This book is only available to enrolled university students');
      }
    }
  }

  // Re-query with populate and without pdfFile
  book = await Book.findById(book._id)
    .populate('category', 'name slug')
    .select('-pdfFile');

  const bookObj = book.toObject();

  if (req.user && req.user.role === 'user') {
    const user = await User.findById(req.user.id);
    const favorite = await Favorite.findOne({ user: req.user.id, book: book._id });
    bookObj.isFavorited = !!favorite;
    bookObj.isPurchased = user.purchasedBooks.some(
      (pid) => pid.toString() === book._id.toString()
    );
  }

  res.status(200).json(new ApiResponse(200, { book: bookObj }));
});

// @desc    Create book (Admin)
// @route   POST /api/books
const createBook = asyncHandler(async (req, res) => {
  const { title, author, description, category, isFree, price, previewPages } = req.body;

  if (!req.files || !req.files.pdfFile) {
    cleanupUploadedFiles(req.files);
    throw new ApiError(400, 'Book file (PDF, EPUB, or TXT) is required');
  }

  if (!title || !String(title).trim() || !author || !String(author).trim() || !category) {
    cleanupUploadedFiles(req.files);
    throw new ApiError(400, 'Title, author, and category are required');
  }

  const pdfFile = req.files.pdfFile[0];
  const coverImage = req.files.coverImage ? req.files.coverImage[0] : null;

  let totalPages;
  try {
    totalPages = await getPageCount(pdfFile.path);
  } catch {
    cleanupUploadedFiles(req.files);
    throw new ApiError(400, 'Failed to process PDF. Ensure it is a valid, uncorrupted PDF file.');
  }

  const bookId = new mongoose.Types.ObjectId();
  let book;
  try {
    const stored = await storeUploadedBookFiles(req, { bookId, pdfFile, coverImage });
    book = await Book.create({
      _id: bookId,
      title,
      author,
      description,
      category,
      ...stored,
      coverImage: stored.coverImage || '',
      totalPages,
      previewPages: previewPages || 5,
      isFree: isFree === 'true',
      price: isFree === 'true' ? 0 : parseInt(price) || 0,
      pdfVersion: 1,
    });
  } catch (err) {
    cleanupUploadedFiles(req.files);
    throw err;
  }
  commitUploadedBookFiles(req);

  await book.populate('category', 'name slug');
  scheduleBookTextIndex(book._id, { force: true });

  res.status(201).json(new ApiResponse(201, { book }, 'Book created successfully'));
});

// @desc    Update book (Admin)
// @route   PUT /api/books/:id
const updateBook = asyncHandler(async (req, res) => {
  const book = await Book.findById(req.params.id);

  if (!book) {
    cleanupUploadedFiles(req.files);
    throw new ApiError(404, 'Book not found');
  }

  const { title, author, description, category, isFree, price, previewPages, isPublished } =
    req.body;

  // Update fields
  if (title) book.title = title;
  if (author) book.author = author;
  if (description !== undefined) book.description = description;
  if (category) book.category = category;
  if (isFree !== undefined) book.isFree = isFree === 'true';
  if (price !== undefined) book.price = parseInt(price) || 0;
  if (previewPages !== undefined) book.previewPages = parseInt(previewPages) || 5;
  if (isPublished !== undefined) book.isPublished = isPublished === 'true';

  const newPdf = req.files?.pdfFile?.[0] || null;
  const newCover = req.files?.coverImage?.[0] || null;
  let newPageCount;
  if (newPdf) {
    try {
      newPageCount = await getPageCount(newPdf.path);
    } catch {
      cleanupUploadedFiles(req.files);
      throw new ApiError(400, 'Failed to process replacement PDF. Ensure it is a valid, uncorrupted PDF file.');
    }
  }

  const oldPdf = { pdfFile: book.pdfFile, pdfStorageKey: book.pdfStorageKey };
  const oldCover = book.coverImage;
  const nextVersion = Math.max(1, parseInt(book.pdfVersion || 1, 10)) + 1;
  if (newPdf || newCover) {
    const stored = await storeUploadedBookFiles(req, {
      bookId: book._id,
      version: nextVersion,
      pdfFile: newPdf,
      coverImage: newCover,
    });
    if (newPdf) {
      book.pdfFile = stored.pdfFile;
      book.pdfStorageKey = stored.pdfStorageKey;
      book.sourceFormat = stored.sourceFormat;
      book.totalPages = newPageCount;
      book.pdfVersion = nextVersion;
      book.chapters = [];
      book.chaptersReady = false;
    }
    if (newCover) book.coverImage = stored.coverImage;
  }

  await book.save();
  commitUploadedBookFiles(req);
  // Old files go only after the new ones are saved.
  if (newPdf) {
    await deletePdfFiles(oldPdf);
    clearRenderCache(book._id);
  }
  if (newCover && oldCover && oldCover !== book.coverImage) await deleteCoverFiles(oldCover);

  await book.populate('category', 'name slug');
  if (newPdf) scheduleBookTextIndex(book._id, { force: true });

  res.status(200).json(new ApiResponse(200, { book }, 'Book updated'));
});

// @desc    Delete book (Admin)
// @route   DELETE /api/books/:id
const deleteBook = asyncHandler(async (req, res) => {
  const book = await Book.findById(req.params.id);

  if (!book) {
    throw new ApiError(404, 'Book not found');
  }

  await Book.findByIdAndDelete(req.params.id);
  await cleanupDeletedBook(book);

  res.status(200).json(new ApiResponse(200, null, 'Book deleted'));
});

// @desc    Mood-based natural language book search
// @route   POST /api/books/mood-search
const moodSearch = asyncHandler(async (req, res) => {
  const { query } = req.body;
  if (!query || !query.trim()) throw new ApiError(400, 'Search query is required');

  const Category = require('../models/Category');
  const categories = await Category.find({ isActive: true }).select('name').lean();
  const categoryNames = categories.map((c) => c.name);

  // Use AI to interpret the mood query
  const { interpretMoodQuery } = require('../services/aiService');
  let interpretation;
  try {
    interpretation = await interpretMoodQuery(query.trim(), categoryNames);
  } catch {
    // Fallback to text search
    interpretation = { keywords: [query.trim()], categories: [], mood: 'general' };
  }

  // Build search filter
  const filter = { isPublished: true };
  filter.$or = [
    { visibility: { $ne: 'private' } },
    { visibility: { $exists: false } },
  ];

  if (interpretation.keywords && interpretation.keywords.length > 0) {
    filter.$text = { $search: interpretation.keywords.join(' ') };
  }

  if (interpretation.categories && interpretation.categories.length > 0) {
    // Use case-insensitive exact match instead of regex to prevent ReDoS
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchedCats = await Category.find({
      name: { $in: interpretation.categories.map((c) => new RegExp(`^${escapeRegex(String(c))}$`, 'i')) },
      isActive: true,
    }).select('_id').lean();
    if (matchedCats.length > 0) {
      filter.category = { $in: matchedCats.map((c) => c._id) };
    }
  }

  const books = await Book.find(filter)
    .populate('category', 'name slug')
    .select('-pdfFile')
    .sort({ averageRating: -1 })
    .limit(12);

  res.status(200).json(new ApiResponse(200, {
    books,
    interpretation,
    query: query.trim(),
  }));
});

// @desc    Get dynamic platform statistics for homepage
// @route   GET /api/books/public-stats
const getPublicStats = asyncHandler(async (req, res) => {
  const ReadingSession = require('../models/ReadingSession');
  const [totalBooks, totalUsers] = await Promise.all([
    Book.countDocuments({ isPublished: true }),
    User.countDocuments(),
  ]);

  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentSessions = await ReadingSession.find({ createdAt: { $gte: yesterday } }).select('pagesViewed').lean();
  const pagesReadToday = recentSessions.reduce((sum, session) => sum + (session.pagesViewed?.length || 0), 0);

  // Dynamic formatting, fallback to baseline numbers
  const booksValue = totalBooks > 0 ? `${totalBooks}+` : '500+';
  const readersValue = totalUsers > 0 ? `${totalUsers}+` : '10K+';
  const pagesValue = pagesReadToday > 0 ? `${500 + pagesReadToday * 10}+` : '50K+';

  res.status(200).json(
    new ApiResponse(200, {
      stats: [
        { label: 'Books Available', value: booksValue, key: 'books' },
        { label: 'Active Readers', value: readersValue, key: 'readers' },
        { label: 'AI Study Tools', value: '8', key: 'tools' },
        { label: 'Pages Read Daily', value: pagesValue, key: 'pages' },
      ],
    })
  );
});

module.exports = { getBooks, getBookById, createBook, updateBook, deleteBook, moodSearch, getPublicStats };
