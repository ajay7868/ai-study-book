const express = require('express');
const router = express.Router();
const {
  getBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
  moodSearch,
  getPublicStats,
} = require('../controllers/bookController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');
const { adminMiddleware } = require('../middleware/adminMiddleware');
const { bookUpload, validateFileContent } = require('../middleware/uploadMiddleware');
const rateLimit = require('express-rate-limit');
const { DISABLE_RATE_LIMITS } = require('../utils/constants');

const moodSearchLimiterCore = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  keyGenerator: (req) => req.user?.id?.toString() || 'anonymous',
  validate: false,
  message: { success: false, message: 'Too many mood searches. Please wait before trying again.' },
});
const moodSearchLimiter = DISABLE_RATE_LIMITS ? (req, res, next) => next() : moodSearchLimiterCore;

// Public routes (with optional auth for purchase/fav status)
router.get('/', optionalAuth, getBooks);
router.get('/public-stats', getPublicStats);
router.post('/mood-search', authMiddleware, moodSearchLimiter, moodSearch);
router.get('/:id', optionalAuth, getBookById);

// Admin routes
router.post('/', authMiddleware, adminMiddleware, bookUpload, validateFileContent, createBook);
router.put('/:id', authMiddleware, adminMiddleware, bookUpload, validateFileContent, updateBook);
router.delete('/:id', authMiddleware, adminMiddleware, deleteBook);

module.exports = router;
