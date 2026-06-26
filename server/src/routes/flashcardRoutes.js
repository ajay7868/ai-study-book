const express = require('express');
const router = express.Router();
const {
  createFlashcard,
  getFlashcards,
  getFlashcard,
  updateFlashcard,
  deleteFlashcard,
  updateFlashcardVisibility,
  upvoteFlashcard,
  getSharedFlashcardsLibrary,
} = require('../controllers/flashcardController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Public routes
router.get('/library/shared', getSharedFlashcardsLibrary);
router.get('/:id', getFlashcard);

// Authenticated routes
router.post('/:bookId', authMiddleware, createFlashcard);
router.get('/book/:bookId', authMiddleware, getFlashcards);
router.put('/:id', authMiddleware, updateFlashcard);
router.delete('/:id', authMiddleware, deleteFlashcard);
router.put('/:id/visibility', authMiddleware, updateFlashcardVisibility);
router.post('/:id/upvote', authMiddleware, upvoteFlashcard);

module.exports = router;
