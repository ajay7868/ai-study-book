const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { renderPage } = require('../services/pdfService');
const { findBookBySlugOrId } = require('../utils/findBook');
const { canAccessBookPage, assertCanAccessBookPage } = require('../utils/bookAccess');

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

  if (pageNumber > book.totalPages) {
    throw new ApiError(400, `Page ${pageNumber} exceeds total pages (${book.totalPages})`);
  }

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Access to this page is restricted',
  });

  const pngBuffer = await renderPage(book.pdfFile, pageNumber, book._id, {
    dpr: req.query.dpr,
  });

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
    'title author slug totalPages previewPages isFree price isPublished language textDirection visibility university'
  );

  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const hasPreviewAccess = await canAccessBookPage({
    book,
    user: req.user,
    pageNumber: 1,
  });
  if (!hasPreviewAccess) {
    throw new ApiError(403, 'This book is only available to enrolled university students');
  }
  const hasFullAccess = await canAccessBookPage({
    book,
    user: req.user,
    pageNumber: Math.max(book.totalPages || 1, 1),
  });

  // Auto-detect RTL from language code
  const RTL_LANGUAGES = ['ar', 'ur', 'he', 'fa', 'ps'];
  const lang = book.language || 'en';
  const direction = book.textDirection || (RTL_LANGUAGES.includes(lang) ? 'rtl' : 'ltr');
  const previewPages = book.isFree ? book.totalPages : Math.min(book.previewPages || 0, book.totalPages || 0);

  res.status(200).json(
    new ApiResponse(200, {
      bookId: book._id,
      slug: book.slug,
      title: book.title,
      author: book.author,
      totalPages: book.totalPages,
      previewPages,
      accessiblePages: hasFullAccess ? book.totalPages : previewPages,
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

  const book = await findBookBySlugOrId(bookId, 'totalPages isFree previewPages isPublished visibility university');
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const hasPreviewAccess = await canAccessBookPage({
    book,
    user: req.user,
    pageNumber: 1,
  });
  if (!hasPreviewAccess) {
    throw new ApiError(403, 'This book is only available to enrolled university students');
  }

  const bookIdStr = book._id.toString();
  const hasFullAccess = await canAccessBookPage({
    book,
    user: req.user,
    pageNumber: Math.max(book.totalPages || 1, 1),
  });
  const previewPages = book.isFree ? book.totalPages : Math.min(book.previewPages || 0, book.totalPages || 0);
  const accessiblePages = hasFullAccess ? book.totalPages : previewPages;

  const pages = [];
  for (let i = 1; i <= accessiblePages; i++) {
    pages.push({
      page: i,
      // HiDPI bitmaps for offline reading (must match client offlineManager fallbacks).
      url: `/api/reader/${bookIdStr}/page/${i}?dpr=2`,
    });
  }

  res.status(200).json(new ApiResponse(200, {
    bookId: bookIdStr,
    totalAccessiblePages: accessiblePages,
    pages,
  }));
});

module.exports = { getPage, getBookInfo, getOfflineManifest };
