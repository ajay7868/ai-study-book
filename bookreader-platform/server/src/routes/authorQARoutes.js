const express = require('express');
const router = express.Router();
const { getBookQA, askQuestion, answerQuestion, addReply, upvoteQuestion } = require('../controllers/authorQAController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { writeLimiter } = require('../middleware/rateLimiter');
const { validateObjectId } = require('../middleware/validate');

// Public: view Q&A (with ObjectId validation)
router.get('/:bookId', validateObjectId('bookId'), getBookQA);

// Auth required
router.use(authMiddleware);

router.post('/:bookId', validateObjectId('bookId'), writeLimiter, askQuestion);
router.post('/:qaId/reply', validateObjectId('qaId'), writeLimiter, addReply);
router.put('/:qaId/upvote', validateObjectId('qaId'), writeLimiter, upvoteQuestion);

module.exports = router;
