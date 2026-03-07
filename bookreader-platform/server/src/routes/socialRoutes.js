const express = require('express');
const router = express.Router();
const { followUser, unfollowUser, getFollowers, getFollowing, getFeed, getPublicProfile } = require('../controllers/socialController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');
const { writeLimiter } = require('../middleware/rateLimiter');
const { validateObjectId } = require('../middleware/validate');

router.get('/profile/:userId', validateObjectId('userId'), optionalAuth, getPublicProfile);

router.use(authMiddleware);

router.post('/follow/:userId', validateObjectId('userId'), writeLimiter, followUser);
router.delete('/follow/:userId', validateObjectId('userId'), writeLimiter, unfollowUser);
router.get('/followers', getFollowers);
router.get('/following', getFollowing);
router.get('/feed', getFeed);

module.exports = router;
