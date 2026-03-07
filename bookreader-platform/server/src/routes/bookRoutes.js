const express = require('express');
const router = express.Router();
const {
  getBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
  moodSearch,
} = require('../controllers/bookController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');
const { adminMiddleware } = require('../middleware/adminMiddleware');
const { bookUpload } = require('../middleware/uploadMiddleware');
const rateLimit = require('express-rate-limit');

const moodSearchLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  keyGenerator: (req) => req.user?.id?.toString() || 'anonymous',
  validate: false,
  message: { success: false, message: 'Too many mood searches. Please wait before trying again.' },
});

// Public routes (with optional auth for purchase/fav status)
router.get('/', optionalAuth, getBooks);
router.post('/mood-search', authMiddleware, moodSearchLimiter, moodSearch);
router.get('/:id', optionalAuth, getBookById);

// Admin routes
router.post('/', authMiddleware, adminMiddleware, bookUpload, createBook);
router.put('/:id', authMiddleware, adminMiddleware, bookUpload, updateBook);
router.delete('/:id', authMiddleware, adminMiddleware, deleteBook);

module.exports = router;
