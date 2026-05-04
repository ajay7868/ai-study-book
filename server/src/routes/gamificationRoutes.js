const express = require('express');
const router = express.Router();
const { getStreak, getBadges } = require('../controllers/gamificationController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);
router.get('/streak', getStreak);
router.get('/badges', getBadges);

module.exports = router;
