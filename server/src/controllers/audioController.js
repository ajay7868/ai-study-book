const fs = require('fs');
const path = require('path');
const Book = require('../models/Book');
const User = require('../models/User');
const UserSubscription = require('../models/UserSubscription');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { findBookBySlugOrId } = require('../utils/findBook');
const objectStorage = require('../services/objectStorageService');

const hasActiveSubscription = async (userId) => {
  const sub = await UserSubscription.findOne({
    user: userId,
    status: 'active',
    endDate: { $gt: new Date() },
  });
  return !!sub;
};

// @desc    Stream audio file for a book
// @route   GET /api/audio/:bookId/stream
const streamAudio = asyncHandler(async (req, res) => {
  const book = await findBookBySlugOrId(req.params.bookId);
  if (!book || !book.isPublished || !book.hasAudio || !book.audioFile) {
    throw new ApiError(404, 'Audio not available for this book');
  }

  // Authorization: purchased, subscribed, or admin/vendor who owns the book
  if (!book.isFree) {
    if (!req.user) throw new ApiError(401, 'Login required');
    if (req.user.role === 'user') {
      const user = await User.findById(req.user.id);
      const hasPurchased = user.purchasedBooks.some(
        (pid) => pid.toString() === book._id.toString()
      );
      if (!hasPurchased && !(await hasActiveSubscription(req.user.id))) {
        throw new ApiError(403, 'Purchase or subscription required');
      }
    } else if (req.user.role === 'vendor') {
      if (!book.vendor || book.vendor.toString() !== req.user.id.toString()) {
        throw new ApiError(403, 'Access denied');
      }
    }
    // admin/superadmin roles have full access (no additional check needed)
  }

  // Prevent path traversal: ensure resolved path stays within uploads directory
  const baseDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
  const audioPath = path.resolve(baseDir, book.audioFile);
  if (!audioPath.startsWith(baseDir)) {
    throw new ApiError(403, 'Invalid audio file path');
  }
  if (!fs.existsSync(audioPath)) {
    // Audio that lives only in object storage: S3 serves Range requests itself.
    if (objectStorage.s3Enabled) {
      const key = path.relative(baseDir, audioPath).split(path.sep).join('/');
      if (await objectStorage.exists(key)) return res.redirect(302, await objectStorage.getSignedReadUrl(key, 300));
    }
    throw new ApiError(404, 'Audio file not found on server');
  }

  const stat = fs.statSync(audioPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = end - start + 1;

    const stream = fs.createReadStream(audioPath, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': 'audio/mpeg',
    });
    stream.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'audio/mpeg',
    });
    fs.createReadStream(audioPath).pipe(res);
  }
});

// @desc    Get audio info for a book
// @route   GET /api/audio/:bookId/info
const getAudioInfo = asyncHandler(async (req, res) => {
  const book = await findBookBySlugOrId(req.params.bookId,
    'hasAudio audioDurationSeconds audioPrice title'
  );
  if (!book) throw new ApiError(404, 'Book not found');

  res.status(200).json(new ApiResponse(200, {
    hasAudio: book.hasAudio,
    durationSeconds: book.audioDurationSeconds,
    audioPrice: book.audioPrice,
  }));
});

module.exports = { streamAudio, getAudioInfo };
