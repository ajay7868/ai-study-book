const express = require('express');
const router = express.Router();
const { saveProgress, getProgress, getAllProgress } = require('../controllers/progressController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.put('/:bookId', saveProgress);
router.get('/:bookId', getProgress);
router.get('/', getAllProgress);

module.exports = router;
