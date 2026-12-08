const express = require('express');
const router = express.Router();
const {
  register, login, sendLoginOtp, verifyLoginOtp,
  getMe, updateMe,
  getMyBooks, uploadBook, updateMyBook, deleteMyBook,
  getDashboard, getPayouts,
  getReadsAnalytics, getDropoffAnalytics, getRevenueAnalytics,
} = require('../controllers/vendorController');
const { getVendorQA, answerQuestion, addReply } = require('../controllers/authorQAController');
const { getVendorPromotions, createPromotion, updatePromotion, deletePromotion } = require('../controllers/promotionController');
const { vendorAuth } = require('../middleware/vendorMiddleware');
const { bookUpload, validateFileContent } = require('../middleware/uploadMiddleware');
const { authLimiter, otpLimiter } = require('../middleware/rateLimiter');
const { validateObjectId } = require('../middleware/validate');
const { addPyqTag } = require('../controllers/pyqController');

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
router.post('/books/:id/pyq', vendorAuth, validateObjectId('id'), addPyqTag);
router.post('/books', vendorAuth, bookUpload, validateFileContent, uploadBook);
router.put('/books/:id', vendorAuth, bookUpload, validateFileContent, updateMyBook);
router.delete('/books/:id', vendorAuth, deleteMyBook);

// Vendor Q&A
router.get('/qa', vendorAuth, getVendorQA);
router.put('/qa/:qaId/answer', vendorAuth, validateObjectId('qaId'), answerQuestion);
router.post('/qa/:qaId/reply', vendorAuth, validateObjectId('qaId'), addReply);

// Vendor analytics
router.get('/analytics/reads', vendorAuth, getReadsAnalytics);
router.get('/analytics/dropoff/:bookId', vendorAuth, getDropoffAnalytics);
router.get('/analytics/revenue', vendorAuth, getRevenueAnalytics);

// Vendor promotions
router.get('/promotions', vendorAuth, getVendorPromotions);
router.post('/promotions', vendorAuth, createPromotion);
router.put('/promotions/:id', vendorAuth, updatePromotion);
router.delete('/promotions/:id', vendorAuth, deletePromotion);

module.exports = router;
