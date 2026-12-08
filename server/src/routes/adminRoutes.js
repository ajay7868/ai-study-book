const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getUsers,
  getUserById,
  getAdminOrders,
  getAdminBooks,
} = require('../controllers/adminController');
const { getAdminQA, answerQuestion, addReply } = require('../controllers/authorQAController');
const {
  getAdminReviews,
  moderateReview,
  adminDeleteReview,
} = require('../controllers/reviewController');
const {
  getAdminPlans, createPlan, updatePlan, deletePlan,
} = require('../controllers/subscriptionController');
const {
  getAdminCoupons, createCoupon, updateCoupon, deleteCoupon,
} = require('../controllers/couponController');
const {
  getAdminCollections, createCollection, updateCollection, deleteCollection,
} = require('../controllers/collectionController');
const { getBlockedUsers, unblockUser } = require('../middleware/abuseProtection');
const {
  getVendors, getVendorById, approveVendor, rejectVendor, suspendVendor, restoreVendor,
  updateCommission, getPendingBooks, approveBook, rejectBook, restoreBook,
} = require('../controllers/adminVendorController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { adminMiddleware } = require('../middleware/adminMiddleware');
const { validateObjectId } = require('../middleware/validate');
const { revokeOrderAccess, adminUnlockOrder } = require('../controllers/orderController');

router.use(authMiddleware, adminMiddleware);

router.get('/dashboard', getDashboardStats);
router.get('/books', getAdminBooks);
router.get('/users', getUsers);
router.get('/users/:id', getUserById);
router.get('/orders', getAdminOrders);
router.post('/orders/:id/revoke', validateObjectId('id'), revokeOrderAccess);
router.post('/orders/:id/unlock', validateObjectId('id'), adminUnlockOrder);
router.get('/qa', getAdminQA);
router.put('/qa/:qaId/answer', validateObjectId('qaId'), answerQuestion);
router.post('/qa/:qaId/reply', validateObjectId('qaId'), addReply);
router.get('/reviews', getAdminReviews);
router.put('/reviews/:id', moderateReview);
router.delete('/reviews/:id', adminDeleteReview);
router.get('/subscription-plans', getAdminPlans);
router.post('/subscription-plans', createPlan);
router.put('/subscription-plans/:id', updatePlan);
router.delete('/subscription-plans/:id', deletePlan);
router.get('/coupons', getAdminCoupons);
router.post('/coupons', createCoupon);
router.put('/coupons/:id', updateCoupon);
router.delete('/coupons/:id', deleteCoupon);
router.get('/collections', getAdminCollections);
router.post('/collections', createCollection);
router.put('/collections/:id', updateCollection);
router.delete('/collections/:id', deleteCollection);
router.get('/blocked-users', getBlockedUsers);
router.delete('/blocked-users/:id', unblockUser);

// Vendor management
router.get('/vendors', getVendors);
router.get('/vendors/:id', getVendorById);
router.put('/vendors/:id/approve', approveVendor);
router.put('/vendors/:id/reject', rejectVendor);
router.put('/vendors/:id/suspend', suspendVendor);
router.put('/vendors/:id/restore', restoreVendor);
router.put('/vendors/:id/commission', updateCommission);
router.get('/vendor-books/pending', getPendingBooks);
router.put('/vendor-books/:bookId/approve', approveBook);
router.put('/vendor-books/:bookId/reject', rejectBook);
router.put('/vendor-books/:bookId/restore', restoreBook);

module.exports = router;
