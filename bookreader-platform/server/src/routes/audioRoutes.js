const express = require('express');
const router = express.Router();
const { streamAudio, getAudioInfo } = require('../controllers/audioController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');
const { streamLimiter } = require('../middleware/rateLimiter');
const { validateObjectId } = require('../middleware/validate');

router.get('/:bookId/info', validateObjectId('bookId'), getAudioInfo);
router.get('/:bookId/stream', validateObjectId('bookId'), authMiddleware, streamLimiter, streamAudio);

module.exports = router;
