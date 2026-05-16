const fs = require('fs');
const path = require('path');
const Book = require('../models/Book');
const objectStorage = require('./objectStorageService');
const logger = require('../config/logger');

async function syncPdfToStorage(bookId, pdfPath, version) {
  if (!objectStorage.s3Enabled || !pdfPath) return null;
  const key = `books/${bookId}/v${version || 1}/original.pdf`;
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

module.exports = {
  schedulePdfSync,
  syncPdfToStorage,
};
