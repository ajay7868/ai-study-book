const express = require('express');
const router = express.Router();
const { askQuestion, summarize, quiz, submitQuiz, flashcards, explain, translate, define, getPageText } = require('../controllers/aiController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { validateAiAsk } = require('../middleware/validate');
const { aiLimiter } = require('../middleware/rateLimiter');
const { aiQuota, getUsageStats } = require('../middleware/aiQuota');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// All AI routes require authentication
router.use(authMiddleware);

// Rate limiter (hard ceiling regardless of tier — prevents API abuse)
router.use(aiLimiter);

// Usage/quota check endpoint (no AI cost — just returns stats)
router.get('/usage', asyncHandler(async (req, res) => {
  const stats = await getUsageStats(req.user.id);
  res.status(200).json(new ApiResponse(200, stats));
}));

// AI endpoints with per-feature quota enforcement
router.post('/ask', validateAiAsk, aiQuota('ask'), askQuestion);
router.post('/summarize', aiQuota('summarize'), summarize);
router.post('/quiz', aiQuota('quiz'), quiz);
router.post('/quiz/submit', submitQuiz);
router.post('/flashcards', aiQuota('flashcards'), flashcards);
router.post('/explain', aiQuota('explain'), explain);
router.post('/translate', aiQuota('translate'), translate);
router.post('/define', aiQuota('define'), define);

// Page text extraction (no AI call — no quota needed)
router.post('/page-text', getPageText);

module.exports = router;
