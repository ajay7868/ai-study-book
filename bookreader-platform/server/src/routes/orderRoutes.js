const express = require('express');
const router = express.Router();
const { createOrder, verifyPayment, getOrders, getOrderById } = require('../controllers/orderController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { validateCreateOrder, validatePaymentVerify } = require('../middleware/validate');

router.post('/create', authMiddleware, validateCreateOrder, createOrder);
router.post('/verify', authMiddleware, validatePaymentVerify, verifyPayment);
router.get('/', authMiddleware, getOrders);
router.get('/:id', authMiddleware, getOrderById);

module.exports = router;
