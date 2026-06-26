const express = require('express');
const router = express.Router();
const { getLeaderboard, getCommunityLeaderboard } = require('../controllers/leaderboardController');

router.get('/', getLeaderboard);
router.get('/community', getCommunityLeaderboard);

module.exports = router;
