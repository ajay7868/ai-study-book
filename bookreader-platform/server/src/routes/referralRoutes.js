const express = require('express');
const router = express.Router();
const { getReferralCode, getReferralStats, applyReferral } = require('../controllers/referralController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.get('/code', authMiddleware, getReferralCode);
router.get('/stats', authMiddleware, getReferralStats);
router.post('/apply', applyReferral);

module.exports = router;
