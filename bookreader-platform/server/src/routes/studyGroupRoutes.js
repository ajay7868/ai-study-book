const express = require('express');
const router = express.Router();
const {
  createGroup, getPublicGroups, getMyGroups, getGroup,
  joinGroup, leaveGroup, setCurrentlyReading,
} = require('../controllers/studyGroupController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');

router.get('/public', getPublicGroups);
router.get('/mine', authMiddleware, getMyGroups);
router.get('/:id', optionalAuth, getGroup);
router.post('/', authMiddleware, createGroup);
router.post('/:id/join', authMiddleware, joinGroup);
router.post('/join', authMiddleware, joinGroup);
router.post('/:id/leave', authMiddleware, leaveGroup);
router.put('/:id/reading', authMiddleware, setCurrentlyReading);

module.exports = router;
