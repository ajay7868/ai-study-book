const express = require('express');
const router = express.Router();
const { startSession, endSession, heartbeat, getMyAnalytics, getReadingSpeed, getTasteProfile, getHeatmap, getCalendar } = require('../controllers/analyticsController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/session/start', startSession);
router.put('/session/:sessionId/end', endSession);
router.put('/session/:sessionId/heartbeat', heartbeat);
router.get('/me', getMyAnalytics);
router.get('/reading-speed/:bookId', getReadingSpeed);
router.get('/taste-profile', getTasteProfile);
router.get('/heatmap', getHeatmap);
router.get('/calendar', getCalendar);

module.exports = router;
