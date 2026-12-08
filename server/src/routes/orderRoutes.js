const express = require('express');
const router = express.Router();
const { createOrder, verifyPayment, razorpayWebhook, getOrders, getOrderById, retryPayment } = require('../controllers/orderController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { validateCreateOrder, validatePaymentVerify, validateObjectId } = require('../middleware/validate');

router.post('/create', authMiddleware, validateCreateOrder, createOrder);
router.post('/webhook', razorpayWebhook);
router.post('/verify', authMiddleware, validatePaymentVerify, verifyPayment);
router.get('/', authMiddleware, getOrders);
router.post('/:id/retry', authMiddleware, validateObjectId('id'), retryPayment);
router.get('/:id', authMiddleware, validateObjectId('id'), getOrderById);

module.exports = router;
