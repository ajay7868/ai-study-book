const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { renderPage } = require('../services/pdfService');
const { stampPageImage, watermarkLabel, watermarkPlacement } = require('../utils/pageWatermark');
const { getPageText, getPageTextItems, getBookChapters, searchBookPages } = require('../services/bookTextIndexService');
const { findBookBySlugOrId } = require('../utils/findBook');
const { canAccessBookPage, assertCanAccessBookPage } = require('../utils/bookAccess');
const { PDF_TEXT_SEARCH_MAX_RESULTS } = require('../utils/constants');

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

  const rendered = await renderPage(book, pageNumber, book._id, {
    dpr: req.query.dpr,
    format: req.query.fmt,
    version: book.pdfVersion || 1,
  });
  const stamped = await stampPageImage(
    rendered.buffer,
    rendered.format,
    watermarkLabel({ userId: req.user.id, phone: req.user.phone }),
    watermarkPlacement(req.user.id)
  );

  res.set({
    'Content-Type': stamped.contentType,
    'Content-Disposition': 'inline',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });

  res.send(stamped.buffer);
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

  const book = await findBookBySlugOrId(bookId, 'title author totalPages isFree previewPages isPublished visibility university textDirection');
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
      url: `/api/reader/${bookIdStr}/page/${i}?dpr=1&fmt=webp`,
    });
  }

  // bookMeta is saved to IndexedDB on the client so the reader can open fully offline
  const bookMeta = {
    bookId: bookIdStr,
    title: book.title,
    author: book.author,
    totalPages: book.totalPages,
    accessiblePages,
    hasFullAccess,
    textDirection: book.textDirection || 'ltr',
    isFree: book.isFree,
    savedAt: Date.now(),
  };

  res.status(200).json(new ApiResponse(200, {
    bookId: bookIdStr,
    totalAccessiblePages: accessiblePages,
    pages,
    bookMeta,
  }));
});

// @desc    Search inside a specific book
// @route   GET /api/reader/:bookId/search?q=...
const searchInBook = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const q = String(req.query.q || '').trim();
  const limit = Math.max(1, Math.min(PDF_TEXT_SEARCH_MAX_RESULTS, parseInt(req.query.limit, 10) || 10));
  if (!q) throw new ApiError(400, 'Search query is required');

  const book = await findBookBySlugOrId(bookId, 'title totalPages previewPages isFree isPublished visibility university pdfVersion pdfFile pdfStorageKey chapters chaptersReady');
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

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
  const previewPages = book.isFree ? book.totalPages : Math.min(book.previewPages || 0, book.totalPages || 0);
  const accessiblePages = hasFullAccess ? book.totalPages : previewPages;

  const results = await searchBookPages(book, q, accessiblePages, limit);
  res.status(200).json(new ApiResponse(200, {
    bookId: book._id,
    title: book.title,
    query: q,
    totalMatches: results.length,
    results,
  }));
});

// @desc    Get extracted page text for a book page
// @route   GET /api/reader/:bookId/page/:pageNum/text
const getPageTextContent = asyncHandler(async (req, res) => {
  const { bookId, pageNum } = req.params;
  const pageNumber = parseInt(pageNum, 10);
  if (!Number.isFinite(pageNumber) || pageNumber < 1) {
    throw new ApiError(400, 'Invalid page number');
  }

  const book = await findBookBySlugOrId(bookId, 'title totalPages previewPages isFree isPublished visibility university pdfVersion pdfFile pdfStorageKey language');
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');
  if (pageNumber > book.totalPages) {
    throw new ApiError(400, `Page ${pageNumber} exceeds total pages (${book.totalPages})`);
  }

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Access to this page is restricted',
  });

  const text = await getPageText(book, pageNumber);
  res.status(200).json(new ApiResponse(200, {
    bookId: book._id,
    pageNumber,
    text,
    language: book.language || 'en',
  }));
});

// @desc    Positioned text items for the page image overlay
// @route   GET /api/reader/:bookId/page/:pageNum/text-layer
const getPageTextLayer = asyncHandler(async (req, res) => {
  const { bookId, pageNum } = req.params;
  const pageNumber = parseInt(pageNum, 10);
  if (!Number.isFinite(pageNumber) || pageNumber < 1) {
    throw new ApiError(400, 'Invalid page number');
  }

  const book = await findBookBySlugOrId(bookId, 'title totalPages previewPages isFree isPublished visibility university pdfVersion pdfFile pdfStorageKey language');
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');
  if (pageNumber > book.totalPages) {
    throw new ApiError(400, `Page ${pageNumber} exceeds total pages (${book.totalPages})`);
  }

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Access to this page is restricted',
  });

  const items = await getPageTextItems(book, pageNumber);
  res.status(200).json(new ApiResponse(200, {
    bookId: book._id,
    pageNumber,
    items,
  }));
});

// @desc    Chapter list from the PDF outline, empty when the file has none
// @route   GET /api/reader/:bookId/chapters
const getChapters = asyncHandler(async (req, res) => {
  const book = await findBookBySlugOrId(
    req.params.bookId,
    'title totalPages previewPages isFree isPublished visibility university pdfFile pdfStorageKey pdfVersion chapters chaptersReady'
  );
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  const hasPreviewAccess = await canAccessBookPage({ book, user: req.user, pageNumber: 1 });
  if (!hasPreviewAccess) {
    throw new ApiError(403, 'This book is only available to enrolled university students');
  }

  const chapters = await getBookChapters(book);
  res.status(200).json(new ApiResponse(200, {
    bookId: book._id,
    chapters,
  }));
});

module.exports = {
  getPage,
  getBookInfo,
  getOfflineManifest,
  searchInBook,
  getPageTextContent,
  getPageTextLayer,
  getChapters,
};
