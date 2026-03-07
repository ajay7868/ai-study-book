const express = require('express');
const router = express.Router();
const { getRecommendations, refreshRecommendations } = require('../controllers/recommendationController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { expensiveOpLimiter } = require('../middleware/rateLimiter');

router.use(authMiddleware);

router.get('/', getRecommendations);
router.post('/refresh', expensiveOpLimiter, refreshRecommendations);

module.exports = router;
