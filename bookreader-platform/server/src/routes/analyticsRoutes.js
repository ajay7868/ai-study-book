const express = require('express');
const router = express.Router();
const { startSession, endSession, heartbeat, getMyAnalytics } = require('../controllers/analyticsController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/session/start', startSession);
router.put('/session/:sessionId/end', endSession);
router.put('/session/:sessionId/heartbeat', heartbeat);
router.get('/me', getMyAnalytics);

module.exports = router;
