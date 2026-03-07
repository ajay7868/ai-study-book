const Book = require('../models/Book');
const User = require('../models/User');
const UserSubscription = require('../models/UserSubscription');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { renderPage } = require('../services/pdfService');
const { findBookBySlugOrId } = require('../utils/findBook');

// Helper: check if user has active subscription
const hasActiveSubscription = async (userId) => {
  const sub = await UserSubscription.findOne({
    user: userId,
    status: 'active',
    endDate: { $gt: new Date() },
  });
  return !!sub;
};

// @desc    Get a single page of a book as PNG
// @route   GET /api/reader/:bookId/page/:pageNum
const getPage = asyncHandler(async (req, res) => {
  const { bookId, pageNum } = req.params;
  const pageNumber = parseInt(pageNum);

  if (isNaN(pageNumber) || pageNumber < 1) {
    throw new ApiError(400, 'Invalid page number');
  }

  const book = await findBookBySlugOrId(bookId);

  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const bookIdStr = book._id.toString();

  if (pageNumber > book.totalPages) {
    throw new ApiError(400, `Page ${pageNumber} exceeds total pages (${book.totalPages})`);
  }

  // Authorization: free OR purchased OR subscribed OR admin
  if (!book.isFree) {
    const isPreviewPage = pageNumber <= book.previewPages;

    if (!isPreviewPage) {
      if (!req.user) {
        throw new ApiError(401, 'Login required to read beyond preview pages');
      }

      if (req.user.role === 'user') {
        const user = await User.findById(req.user.id);
        const hasPurchased = user.purchasedBooks.some(
          (pid) => pid.toString() === bookIdStr
        );

        if (!hasPurchased) {
          const isSubscribed = await hasActiveSubscription(req.user.id);
          if (!isSubscribed) {
            throw new ApiError(403, 'Purchase or subscription required to read this page');
          }
        }
      }
    }
  }

  const pngBuffer = await renderPage(book.pdfFile, pageNumber, book._id);

  res.set({
    'Content-Type': 'image/png',
    'Content-Disposition': 'inline',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });

  res.send(pngBuffer);
});

// @desc    Get book reading metadata
// @route   GET /api/reader/:bookId/info
const getBookInfo = asyncHandler(async (req, res) => {
  const { bookId } = req.params;

  const book = await findBookBySlugOrId(bookId,
    'title author slug totalPages previewPages isFree price isPublished language textDirection'
  );

  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const bookIdStr = book._id.toString();
  let hasFullAccess = book.isFree;

  if (!book.isFree && req.user && req.user.role === 'user') {
    const user = await User.findById(req.user.id);
    const hasPurchased = user.purchasedBooks.some(
      (pid) => pid.toString() === bookIdStr
    );

    if (hasPurchased) {
      hasFullAccess = true;
    } else {
      hasFullAccess = await hasActiveSubscription(req.user.id);
    }
  }

  // Admins always have full access
  if (req.user && (req.user.role === 'admin' || req.user.role === 'superadmin')) {
    hasFullAccess = true;
  }

  // Auto-detect RTL from language code
  const RTL_LANGUAGES = ['ar', 'ur', 'he', 'fa', 'ps'];
  const lang = book.language || 'en';
  const direction = book.textDirection || (RTL_LANGUAGES.includes(lang) ? 'rtl' : 'ltr');

  res.status(200).json(
    new ApiResponse(200, {
      bookId: book._id,
      slug: book.slug,
      title: book.title,
      author: book.author,
      totalPages: book.totalPages,
      previewPages: book.isFree ? book.totalPages : book.previewPages,
      accessiblePages: hasFullAccess ? book.totalPages : book.previewPages,
      hasFullAccess,
      isFree: book.isFree,
      price: book.price,
      language: lang,
      textDirection: direction,
    })
  );
});

// @desc    Get offline manifest (list of page URLs for caching)
// @route   GET /api/reader/:bookId/offline-manifest
const getOfflineManifest = asyncHandler(async (req, res) => {
  const { bookId } = req.params;

  const book = await findBookBySlugOrId(bookId, 'totalPages isFree previewPages isPublished');
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const bookIdStr = book._id.toString();
  let accessiblePages = book.isFree ? book.totalPages : book.previewPages;

  if (req.user && req.user.role === 'user') {
    const user = await User.findById(req.user.id);
    const hasPurchased = user.purchasedBooks.some(
      (pid) => pid.toString() === bookIdStr
    );
    if (hasPurchased || await hasActiveSubscription(req.user.id)) {
      accessiblePages = book.totalPages;
    }
  }

  if (req.user && (req.user.role === 'admin' || req.user.role === 'superadmin')) {
    accessiblePages = book.totalPages;
  }

  const pages = [];
  for (let i = 1; i <= accessiblePages; i++) {
    pages.push({
      page: i,
      url: `/api/reader/${bookIdStr}/page/${i}`,
    });
  }

  res.status(200).json(new ApiResponse(200, {
    bookId: bookIdStr,
    totalAccessiblePages: accessiblePages,
    pages,
  }));
});

module.exports = { getPage, getBookInfo, getOfflineManifest };
