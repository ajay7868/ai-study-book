const express = require('express');
const router = express.Router();
const {
  createReview,
  getReviews,
  updateReview,
  deleteReview,
} = require('../controllers/reviewController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Public
router.get('/:bookId', getReviews);

// Authenticated
router.post('/:bookId', authMiddleware, createReview);
router.put('/:id', authMiddleware, updateReview);
router.delete('/:id', authMiddleware, deleteReview);

module.exports = router;
