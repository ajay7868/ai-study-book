const express = require('express');
const router = express.Router();
const { askDoubt, getPageDoubts, getDoubtCounts, upvoteDoubt } = require('../controllers/doubtController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.post('/:bookId', authMiddleware, askDoubt);
router.get('/:bookId/counts', authMiddleware, getDoubtCounts);
router.get('/:bookId/:pageNumber', authMiddleware, getPageDoubts);
router.post('/:id/upvote', authMiddleware, upvoteDoubt);

module.exports = router;
