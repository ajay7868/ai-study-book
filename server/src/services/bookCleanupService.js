const fs = require('fs');
const path = require('path');
const Book = require('../models/Book');
const BookPageText = require('../models/BookPageText');
const Favorite = require('../models/Favorite');
const objectStorage = require('./objectStorageService');
const { clearRenderCache } = require('./pdfService');
const { UPLOAD_DIR } = require('../utils/constants');
const logger = require('../config/logger');

const isInside = (root, target) => {
  const rel = path.relative(root, target);
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
};

/**
 * Books are hard-deleted (Book has no deletedAt). Call this after the Book document
 * is gone to remove everything derived from it:
 *  - BookPageText rows (search index / text layer) and Favorites
 *  - the PDF, cover, and audio files on local disk — only inside UPLOAD_DIR, and only
 *    when no other book points at the same file
 *  - render caches: UPLOAD_DIR/renders/<id>/ and storage renders/<id>/
 *  - synced PDF copies: storage books/<id>/
 * "Storage" is S3 when STORAGE_PROVIDER=s3, otherwise UPLOAD_DIR/assets/.
 * Orders, reviews, notes, highlights, and reading progress are kept: they are
 * purchase records and user-owned history.
 *
 * Every step is best-effort: a failure is logged and reported, never thrown, so the
 * delete request still succeeds once the Book document is removed.
 */
async function cleanupDeletedBook(book) {
  const bookId = String(book._id);
  const report = { pageTextRows: 0, favorites: 0, files: [], errors: [] };

  const attempt = async (step, fn) => {
    try {
      return await fn();
    } catch (error) {
      report.errors.push(step);
      logger.warn('book cleanup step failed', { bookId, step, error: error?.message || String(error) });
      return null;
    }
  };

  const pageText = await attempt('pageText', () => BookPageText.deleteMany({ book: book._id }));
  report.pageTextRows = pageText?.deletedCount || 0;
  const favorites = await attempt('favorites', () => Favorite.deleteMany({ book: book._id }));
  report.favorites = favorites?.deletedCount || 0;

  const root = path.resolve(UPLOAD_DIR);
  const localFiles = [
    ['pdfFile', book.pdfFile && path.resolve(book.pdfFile)],
    ['coverImage', book.coverImage && path.resolve(root, book.coverImage)],
    ['audioFile', book.audioFile && path.resolve(root, book.audioFile)],
  ];
  for (const [field, fullPath] of localFiles) {
    if (!fullPath || !isInside(root, fullPath)) continue;
    const shared = await attempt(`${field}:shared`, async () => (
      !!(await Book.exists({ _id: { $ne: book._id }, [field]: book[field] }))
    ));
    // true = another book uses it; null = check failed. Keep the file in both cases.
    if (shared !== false) continue;
    const removed = await attempt(field, async () => {
      if (!fs.existsSync(fullPath)) return false;
      await fs.promises.unlink(fullPath);
      return true;
    });
    if (removed) report.files.push(field);
  }

  await attempt('renders', () => clearRenderCache(bookId));
  await attempt('storage', () => objectStorage.deletePrefix(`books/${bookId}/`));
  // Covers are stored by their public path (covers/<file>), outside books/<id>/.
  if (objectStorage.s3Enabled && /^covers\/[^/\\]+$/.test(book.coverImage || '')) {
    const coverShared = await attempt('coverImage:storage:shared', async () => (
      !!(await Book.exists({ _id: { $ne: book._id }, coverImage: book.coverImage }))
    ));
    if (coverShared === false) await attempt('coverImage:storage', () => objectStorage.deleteKey(book.coverImage));
  }

  return report;
}

module.exports = { cleanupDeletedBook };
