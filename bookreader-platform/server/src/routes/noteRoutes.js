const express = require('express');
const router = express.Router();
const { createNote, getNotes, updateNote, deleteNote, toggleNoteShare, getPublicNotes } = require('../controllers/noteController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Public: view shared notes for a book
router.get('/:bookId/public', getPublicNotes);

// Authenticated
router.post('/:bookId', authMiddleware, createNote);
router.get('/:bookId', authMiddleware, getNotes);
router.put('/:id', authMiddleware, updateNote);
router.put('/:id/share', authMiddleware, toggleNoteShare);
router.delete('/:id', authMiddleware, deleteNote);

module.exports = router;
