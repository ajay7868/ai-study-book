const express = require('express');
const router = express.Router();
const {
  getPlans, subscribe, verifySubscription, getMySubscription, cancelSubscription,
  startTrial, getTrialStatus,
} = require('../controllers/subscriptionController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Public
router.get('/plans', getPlans);

// Authenticated
router.post('/subscribe', authMiddleware, subscribe);
router.post('/verify', authMiddleware, verifySubscription);
router.get('/me', authMiddleware, getMySubscription);
router.post('/cancel', authMiddleware, cancelSubscription);

// Trial routes
router.post('/trial/start', authMiddleware, startTrial);
router.get('/trial/status', authMiddleware, getTrialStatus);

module.exports = router;
