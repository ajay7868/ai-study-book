const express = require('express');
const router = express.Router();
const { sendOtp, verifyOtp, getMe, updateMe, adminLogin, firebaseVerify } = require('../controllers/authController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { otpLimiter, authLimiter } = require('../middleware/rateLimiter');
const { validateSendOtp, validateVerifyOtp, validateAdminLogin } = require('../middleware/validate');

router.post('/send-otp', otpLimiter, validateSendOtp, sendOtp);
router.post('/verify-otp', authLimiter, validateVerifyOtp, verifyOtp);
router.post('/firebase-verify', authLimiter, firebaseVerify);
router.get('/me', authMiddleware, getMe);
router.put('/me', authMiddleware, updateMe);
router.post('/admin/login', authLimiter, validateAdminLogin, adminLogin);

module.exports = router;
