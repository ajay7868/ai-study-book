const express = require('express');
const router = express.Router();
const { getRevisionQueue, getRevisionPlan, clearRevision, savePageForOffline } = require('../controllers/revisionController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);
router.get('/plan', getRevisionPlan);
router.get('/', getRevisionQueue);
router.post('/saved-page', savePageForOffline);
router.post('/:id/clear', clearRevision);

module.exports = router;
