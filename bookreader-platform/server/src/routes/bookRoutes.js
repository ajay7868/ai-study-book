const express = require('express');
const router = express.Router();
const {
  getBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
} = require('../controllers/bookController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');
const { adminMiddleware } = require('../middleware/adminMiddleware');
const { bookUpload } = require('../middleware/uploadMiddleware');

// Public routes (with optional auth for purchase/fav status)
router.get('/', optionalAuth, getBooks);
router.get('/:id', optionalAuth, getBookById);

// Admin routes
router.post('/', authMiddleware, adminMiddleware, bookUpload, createBook);
router.put('/:id', authMiddleware, adminMiddleware, bookUpload, updateBook);
router.delete('/:id', authMiddleware, adminMiddleware, deleteBook);

module.exports = router;
