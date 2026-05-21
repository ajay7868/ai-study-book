const express = require('express');
const router = express.Router();
const { submitFeedback } = require('../controllers/feedbackController');
const { optionalAuth } = require('../middleware/authMiddleware');
const { writeLimiter } = require('../middleware/rateLimiter');

router.post('/', optionalAuth, writeLimiter, submitFeedback);

module.exports = router;
