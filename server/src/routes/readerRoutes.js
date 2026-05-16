const express = require('express');
const router = express.Router();
const {
  getPage,
  getBookInfo,
  getOfflineManifest,
  searchInBook,
  getPageTextContent,
} = require('../controllers/readerController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');
const { readerLimiter } = require('../middleware/rateLimiter');

// Page rendering requires login (even for free books)
router.get('/:bookId/page/:pageNum', authMiddleware, readerLimiter, getPage);

// Book info can be public (for preview page count display)
router.get('/:bookId/info', optionalAuth, getBookInfo);

// Offline manifest (list of cacheable page URLs)
router.get('/:bookId/offline-manifest', authMiddleware, getOfflineManifest);
router.get('/:bookId/search', authMiddleware, readerLimiter, searchInBook);
router.get('/:bookId/page/:pageNum/text', authMiddleware, readerLimiter, getPageTextContent);

module.exports = router;
