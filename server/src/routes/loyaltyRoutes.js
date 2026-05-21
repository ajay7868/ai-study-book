const express = require('express');
const router = express.Router();
const { getMyLoyalty } = require('../controllers/loyaltyController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);
router.get('/me', getMyLoyalty);

module.exports = router;
