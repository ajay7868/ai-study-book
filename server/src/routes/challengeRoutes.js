const express = require('express');
const router = express.Router();
const {
  getChallenges,
  createChallenge,
  updateChallenge,
  deleteChallenge,
  getMyGroupChallenges,
  createGroupChallenge,
  getGroupChallengeScoreboard,
} = require('../controllers/challengeController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { writeLimiter } = require('../middleware/rateLimiter');
const { validateObjectId } = require('../middleware/validate');

router.use(authMiddleware);

router.get('/', getChallenges);
router.get('/groups/mine', getMyGroupChallenges);
router.post('/groups/:groupId', writeLimiter, validateObjectId('groupId'), createGroupChallenge);
router.get('/groups/:groupId/:challengeId/scoreboard', validateObjectId('groupId'), validateObjectId('challengeId'), getGroupChallengeScoreboard);
router.post('/', writeLimiter, createChallenge);
router.put('/:id', validateObjectId('id'), writeLimiter, updateChallenge);
router.delete('/:id', validateObjectId('id'), deleteChallenge);

module.exports = router;
