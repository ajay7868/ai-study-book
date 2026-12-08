const fs = require('fs');
const path = require('path');
const Book = require('../models/Book');
const objectStorage = require('./objectStorageService');
const logger = require('../config/logger');
const { UPLOAD_DIR } = require('../utils/constants');

const pdfStorageKey = (bookId, version) => `books/${bookId}/v${version || 1}/original.pdf`;

async function syncPdfToStorage(bookId, pdfPath, version) {
  if (!objectStorage.s3Enabled || !pdfPath) return null;
  const key = pdfStorageKey(bookId, version);
  try {
    const full = path.resolve(pdfPath);
    const buffer = fs.readFileSync(full);
    await objectStorage.putBuffer(key, buffer, {
      contentType: 'application/pdf',
      cacheControl: 'private, max-age=31536000, immutable',
    });
    await Book.findByIdAndUpdate(bookId, { pdfStorageKey: key });
    return key;
  } catch (error) {
    logger.warn('pdf storage sync failed', { bookId: String(bookId), error: error?.message || String(error) });
    return null;
  }
}

function schedulePdfSync(bookId, pdfPath, version) {
  setImmediate(() => {
    syncPdfToStorage(bookId, pdfPath, version).catch(() => {});
  });
}

const stage = (req, key) => {
  if (!req) return;
  req.stagedStorageKeys = req.stagedStorageKeys || [];
  req.stagedStorageKeys.push(key);
};

/**
 * Store uploaded files before the Book document is written. With
 * STORAGE_PROVIDER=s3 the PDF and cover are uploaded now, so any API instance
 * can serve the book as soon as the response is sent.
 *
 * @returns {Promise<{ pdfFile?: string, pdfStorageKey?: string, sourceFormat?: string, coverImage?: string }>}
 *   Fields to merge into the Book document.
 */
async function storeUploadedBookFiles(req, { bookId, version = 1, pdfFile = null, coverImage = null }) {
  const stored = {};
  if (pdfFile) {
    stored.pdfFile = pdfFile.path;
    stored.pdfStorageKey = '';
    stored.sourceFormat = pdfFile.sourceFormat || 'pdf';
    if (objectStorage.s3Enabled) {
      const key = pdfStorageKey(bookId, version);
      await objectStorage.putBuffer(key, await fs.promises.readFile(pdfFile.path), {
        contentType: 'application/pdf',
        cacheControl: 'private, max-age=31536000, immutable',
      });
      stage(req, key);
      stored.pdfStorageKey = key;
    }
  }
  if (coverImage) {
    stored.coverImage = `covers/${coverImage.filename}`;
    if (objectStorage.s3Enabled) {
      await objectStorage.putBuffer(stored.coverImage, await fs.promises.readFile(coverImage.path), {
        contentType: coverImage.mimetype || 'application/octet-stream',
        cacheControl: 'public, max-age=31536000, immutable',
      });
      stage(req, stored.coverImage);
    }
  }
  return stored;
}

/** Call once the Book document referencing the uploaded files is saved. */
function commitUploadedBookFiles(req) {
  if (req) req.bookFilesCommitted = true;
}

async function discardStagedUploads(req) {
  const keys = req?.stagedStorageKeys || [];
  req.stagedStorageKeys = [];
  await Promise.all(keys.map((key) => objectStorage.deleteKey(key).catch(() => {})));
}

const removeLocal = (filePath) => {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore cleanup failure
  }
};

/** Delete a replaced cover (`covers/<file>`) unless another book still uses it. */
async function deleteCoverFiles(coverImage) {
  if (!coverImage || !/^covers\/[^/\\]+$/.test(coverImage)) return;
  if (await Book.exists({ coverImage })) return;
  removeLocal(path.join(UPLOAD_DIR, coverImage));
  if (objectStorage.s3Enabled) await objectStorage.deleteKey(coverImage).catch(() => {});
}

/**
 * For update routes that only accept a new cover: stores it, points the book at
 * it, and drops any book file sent with the request (those routes ignore it).
 * Save the book, then call commitUploadedBookFiles and deleteCoverFiles(old).
 * @returns {Promise<string|null>} previous coverImage when replaced
 */
async function stageCoverReplacement(req, book) {
  for (const f of req.files?.pdfFile || []) removeLocal(f.path);
  const cover = req.files?.coverImage?.[0];
  if (!cover) return null;
  const stored = await storeUploadedBookFiles(req, { bookId: book._id, coverImage: cover });
  const previous = book.coverImage || null;
  book.coverImage = stored.coverImage;
  return previous;
}

/** Delete a replaced PDF version from local disk and object storage. */
async function deletePdfFiles({ pdfFile, pdfStorageKey: key }) {
  removeLocal(pdfFile);
  if (key && objectStorage.s3Enabled) await objectStorage.deleteKey(key).catch(() => {});
}

module.exports = {
  pdfStorageKey,
  schedulePdfSync,
  syncPdfToStorage,
  storeUploadedBookFiles,
  commitUploadedBookFiles,
  discardStagedUploads,
  deleteCoverFiles,
  deletePdfFiles,
  stageCoverReplacement,
};
