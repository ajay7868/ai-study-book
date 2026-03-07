const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { askQuestion, summarize, quiz, flashcards, explain, translate, define, getPageText } = require('../controllers/aiController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { validateAiAsk } = require('../middleware/validate');

// AI-specific rate limit: 20 requests per user per 10 minutes
// Prevents one user from draining the entire Gemini free quota
const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 20,
  keyGenerator: (req) => req.user?.id?.toString() || 'anonymous',
  validate: false,
  message: {
    success: false,
    message: 'AI rate limit reached. Please wait 10 minutes before making more AI requests.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(authMiddleware);
router.use(aiLimiter);

router.post('/ask', validateAiAsk, askQuestion);
router.post('/summarize', summarize);
router.post('/quiz', quiz);
router.post('/flashcards', flashcards);
router.post('/explain', explain);
router.post('/translate', translate);
router.post('/define', define);
router.post('/page-text', getPageText);

module.exports = router;
