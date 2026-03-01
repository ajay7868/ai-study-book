const express = require('express');
const router = express.Router();
const { getPage, getBookInfo } = require('../controllers/readerController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');

// Page rendering requires login (even for free books)
router.get('/:bookId/page/:pageNum', authMiddleware, getPage);

// Book info can be public (for preview page count display)
router.get('/:bookId/info', optionalAuth, getBookInfo);

module.exports = router;
