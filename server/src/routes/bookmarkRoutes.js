const express = require('express');
const router = express.Router();
const { toggleBookmark, getBookmarks, deleteBookmark } = require('../controllers/bookmarkController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/:bookId', toggleBookmark);
router.get('/:bookId', getBookmarks);
router.delete('/:id', deleteBookmark);

module.exports = router;
