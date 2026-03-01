const express = require('express');
const router = express.Router();
const {
  register, login, sendLoginOtp, verifyLoginOtp,
  getMe, updateMe,
  getMyBooks, uploadBook, updateMyBook, deleteMyBook,
  getDashboard, getPayouts,
} = require('../controllers/vendorController');
const { vendorAuth } = require('../middleware/vendorMiddleware');
const { bookUpload } = require('../middleware/uploadMiddleware');
const { authLimiter, otpLimiter } = require('../middleware/rateLimiter');

// Public - Email login
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);

// Public - Mobile OTP login
router.post('/send-otp', otpLimiter, sendLoginOtp);
router.post('/verify-otp', authLimiter, verifyLoginOtp);

// Authenticated vendor
router.get('/me', vendorAuth, getMe);
router.put('/me', vendorAuth, updateMe);
router.get('/dashboard', vendorAuth, getDashboard);
router.get('/payouts', vendorAuth, getPayouts);

// Vendor book management
router.get('/books', vendorAuth, getMyBooks);
router.post('/books', vendorAuth, bookUpload, uploadBook);
router.put('/books/:id', vendorAuth, bookUpload, updateMyBook);
router.delete('/books/:id', vendorAuth, deleteMyBook);

module.exports = router;
