const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const ApiError = require('../utils/ApiError');
const logger = require('../config/logger');
const { BOOK_CONVERT } = require('../utils/constants');
const { convertBookFileInWorker } = require('../services/bookConversion');

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const MAX_COVER_SIZE = parseInt(process.env.MAX_COVER_SIZE, 10) || 5242880;

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const removeFile = (filePath) => {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore cleanup failure
    }
  }
};

const cleanupUploadedFiles = (files) => {
  if (!files) return;
  for (const fieldFiles of Object.values(files)) {
    for (const f of fieldFiles || []) removeFile(f?.path);
  }
};

// The `pdfFile` field name is kept for client compatibility; it accepts PDF, EPUB or TXT.
const BOOK_FORMAT_BY_EXT = { '.pdf': 'pdf', '.epub': 'epub', '.txt': 'txt' };
const BOOK_FORMAT_BY_MIME = {
  'application/pdf': 'pdf',
  'application/epub+zip': 'epub',
  'text/plain': 'txt',
};
// Browsers and OSes often label EPUBs this way; the extension then decides.
const GENERIC_MIMES = new Set(['', 'application/octet-stream', 'binary/octet-stream', 'application/zip', 'application/x-zip-compressed']);

/** Format the uploader claims (extension first, then MIME). null when unsupported or contradictory. */
const declaredBookFormat = (file) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
  const byExt = BOOK_FORMAT_BY_EXT[ext];
  const byMime = BOOK_FORMAT_BY_MIME[mime];
  if (byExt && byMime && byExt !== byMime) return null;
  if (byExt && (byMime || GENERIC_MIMES.has(mime))) return byExt;
  if (byMime && !byExt) return byMime;
  return null;
};

const bookStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    let dest;
    if (file.fieldname === 'pdfFile') {
      dest = path.join(UPLOAD_DIR, 'books');
    } else if (file.fieldname === 'coverImage') {
      dest = path.join(UPLOAD_DIR, 'covers');
    } else {
      return cb(new ApiError(400, 'Unexpected upload field'));
    }
    ensureDir(dest);
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'pdfFile') {
    if (declaredBookFormat(file)) {
      cb(null, true);
    } else {
      cb(new ApiError(400, 'Only PDF, EPUB, or TXT files are allowed for book upload'), false);
    }
  } else if (file.fieldname === 'coverImage') {
    const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowedImageTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new ApiError(400, 'Only JPEG, PNG, WebP, and GIF images are allowed'), false);
    }
  } else {
    cb(new ApiError(400, 'Unexpected field'), false);
  }
};

const bookUpload = multer({
  storage: bookStorage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_PDF_SIZE) || 52428800,
  },
}).fields([
  { name: 'pdfFile', maxCount: 1 },
  { name: 'coverImage', maxCount: 1 },
]);

/**
 * Validate uploaded file magic bytes after multer saves them.
 * Prevents spoofed MIME types (e.g., .exe renamed to .pdf).
 */
const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46]); // %PDF
const ZIP_MAGIC = Buffer.from([0x50, 0x4B, 0x03, 0x04]); // PK\x03\x04 (EPUB container)
const IMAGE_MAGIC = {
  jpeg: Buffer.from([0xFF, 0xD8, 0xFF]),
  png: Buffer.from([0x89, 0x50, 0x4E, 0x47]),
  gif: Buffer.from([0x47, 0x49, 0x46]),
  webp: Buffer.from([0x52, 0x49, 0x46, 0x46]), // RIFF header
};

const readHeader = (filePath, length) => {
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(length);
    const bytes = fs.readSync(fd, header, 0, length, 0);
    return header.subarray(0, bytes);
  } finally {
    fs.closeSync(fd);
  }
};

// Quick binary sniff on the first 8 KB; the converter validates the whole file as UTF-8.
const looksLikeText = (header) => {
  if (!header.length || header.includes(0)) return false;
  let controls = 0;
  for (const byte of header) {
    if (byte < 0x09 || (byte > 0x0D && byte < 0x20) || byte === 0x7F) controls += 1;
  }
  return controls <= Math.max(2, header.length * 0.01);
};

const bookContentError = (format, header) => {
  if (format === 'pdf' && !header.subarray(0, 4).equals(PDF_MAGIC)) {
    return 'Invalid PDF file. File content does not match PDF format.';
  }
  if (format === 'epub' && !header.subarray(0, 4).equals(ZIP_MAGIC)) {
    return 'Invalid EPUB file. File content is not an EPUB (zip) archive.';
  }
  if (format === 'txt' && !looksLikeText(header)) {
    return 'Invalid TXT file. File must be UTF-8 plain text.';
  }
  return null;
};

/**
 * Converted or uploaded files are deleted when the request ends in an error
 * before a controller commits them (see bookAssetService.commitUploadedBookFiles).
 */
const cleanupOnFailedResponse = (req, res) => {
  if (req.uploadCleanupHooked) return;
  req.uploadCleanupHooked = true;
  res.on('finish', () => {
    if (res.statusCode < 400 || req.bookFilesCommitted) return;
    cleanupUploadedFiles(req.files);
    require('../services/bookAssetService').discardStagedUploads(req).catch(() => {});
  });
};

/** Converts an EPUB/TXT upload to PDF in place so every controller sees a PDF. */
const convertUploadedBook = async (req, bookFile) => {
  const format = bookFile.sourceFormat;
  const outputName = `${crypto.randomUUID()}.pdf`;
  const outputPath = path.join(path.dirname(bookFile.path), outputName);
  const wantsCover = format === 'epub' && !req.files.coverImage?.length;
  const coversDir = path.join(UPLOAD_DIR, 'covers');
  if (wantsCover) ensureDir(coversDir);
  const coverOutputBase = wantsCover ? path.join(coversDir, crypto.randomUUID()) : null;
  const body = req.body || {};

  let result;
  try {
    result = await convertBookFileInWorker({
      format,
      inputPath: bookFile.path,
      outputPath,
      coverOutputBase,
      title: body.title,
      author: body.author,
      maxPages: BOOK_CONVERT.MAX_PAGES,
      maxCoverBytes: MAX_COVER_SIZE,
      fontPaths: BOOK_CONVERT.FONT_PATHS,
    }, { timeoutMs: BOOK_CONVERT.TIMEOUT_MS });
  } catch (err) {
    removeFile(outputPath);
    if (coverOutputBase) {
      for (const ext of ['.jpg', '.png', '.gif', '.webp']) removeFile(`${coverOutputBase}${ext}`);
    }
    throw err;
  }

  removeFile(bookFile.path);
  const baseName = path.basename(bookFile.originalname || 'book', path.extname(bookFile.originalname || ''));
  Object.assign(bookFile, {
    path: outputPath,
    filename: outputName,
    originalname: `${baseName}.pdf`,
    mimetype: 'application/pdf',
    size: fs.statSync(outputPath).size,
    conversion: { pageCount: result.pageCount, outlineCount: result.outlineCount },
  });

  if (result.coverPath) {
    req.files.coverImage = [{
      fieldname: 'coverImage',
      originalname: path.basename(result.coverPath),
      filename: path.basename(result.coverPath),
      path: result.coverPath,
      mimetype: result.coverMimeType,
      size: fs.statSync(result.coverPath).size,
      extractedFrom: 'epub',
    }];
  }

  req.body = body;
  if (!String(body.title || '').trim() && result.metadata.title) body.title = result.metadata.title.slice(0, 200);
  if (!String(body.author || '').trim() && result.metadata.author) body.author = result.metadata.author.slice(0, 100);
  if (result.missingGlyphs) {
    logger.warn('book conversion: characters without a font glyph', { missingGlyphs: result.missingGlyphs, format });
  }
};

const validateFileContent = async (req, res, next) => {
  if (!req.files) return next();
  cleanupOnFailedResponse(req, res);

  const reject = (status, message) => {
    cleanupUploadedFiles(req.files);
    return res.status(status).json({ success: false, message });
  };

  try {
    const bookFile = req.files.pdfFile && req.files.pdfFile[0];
    if (bookFile) {
      const format = declaredBookFormat(bookFile);
      const problem = format
        ? bookContentError(format, readHeader(bookFile.path, 8192))
        : 'Only PDF, EPUB, or TXT files are allowed for book upload';
      if (problem) return reject(400, problem);
      bookFile.sourceFormat = format;
    }

    // Validate image
    if (req.files.coverImage && req.files.coverImage[0]) {
      const cover = req.files.coverImage[0];
      if (cover.size > MAX_COVER_SIZE) {
        return reject(400, 'Cover image exceeds maximum allowed size.');
      }
      const header = readHeader(cover.path, 12);
      const isValid =
        header.subarray(0, 3).equals(IMAGE_MAGIC.jpeg) ||
        header.subarray(0, 4).equals(IMAGE_MAGIC.png) ||
        header.subarray(0, 3).equals(IMAGE_MAGIC.gif) ||
        header.subarray(0, 4).equals(IMAGE_MAGIC.webp);

      if (!isValid) {
        return reject(400, 'Invalid image file. File content does not match image format.');
      }
    }

    if (bookFile && bookFile.sourceFormat !== 'pdf') {
      try {
        await convertUploadedBook(req, bookFile);
      } catch (err) {
        if (!err.statusCode) logger.error('book conversion failed', { error: err.message });
        return reject(err.statusCode && err.statusCode < 500 ? err.statusCode : 400, err.message || 'Could not convert this book file.');
      }
    }
  } catch (err) {
    return reject(400, 'File validation failed.');
  }

  next();
};

module.exports = { bookUpload, validateFileContent, cleanupUploadedFiles, declaredBookFormat };
