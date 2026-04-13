const express = require('express');
const router = express.Router();
const {
  joinUniversity,
  getMyUniversities,
  getUniversityPrivateBooks,
  leaveUniversity,
} = require('../controllers/studentUniversityController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validate');

// All routes require user auth
router.use(authMiddleware);

router.post('/join', joinUniversity);
router.get('/my-universities', getMyUniversities);
router.get('/:universityId/books', validateObjectId('universityId'), getUniversityPrivateBooks);
router.delete('/:universityId/leave', validateObjectId('universityId'), leaveUniversity);

module.exports = router;
