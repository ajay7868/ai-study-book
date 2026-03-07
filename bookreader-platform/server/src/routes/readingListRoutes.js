const express = require('express');
const router = express.Router();
const { getMyLists, createList, updateList, deleteList, addBook, removeBook, getPublicList } = require('../controllers/readingListController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { writeLimiter } = require('../middleware/rateLimiter');
const { validateObjectId } = require('../middleware/validate');

// Public
router.get('/public/:slug', getPublicList);

// Auth required
router.use(authMiddleware);

router.get('/', getMyLists);
router.post('/', writeLimiter, createList);
router.put('/:id', validateObjectId('id'), writeLimiter, updateList);
router.delete('/:id', validateObjectId('id'), deleteList);
router.post('/:id/books', validateObjectId('id'), writeLimiter, addBook);
router.delete('/:id/books/:bookId', validateObjectId('id', 'bookId'), removeBook);

module.exports = router;
