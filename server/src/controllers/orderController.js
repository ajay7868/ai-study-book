const Order = require('../models/Order');
const Book = require('../models/Book');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { createRazorpayOrder, verifyRazorpaySignature } = require('../services/paymentService');
const { sendPurchaseReceipt } = require('../services/emailService');
const { notifyPurchaseSuccess, notifyNewSale } = require('../services/notifyService');
const Coupon = require('../models/Coupon');
const { validateCouponForAmount } = require('../utils/couponValidation');

// @desc    Create a Razorpay order for book purchase
// @route   POST /api/orders/create
const createOrder = asyncHandler(async (req, res) => {
  const { bookId, couponCode } = req.body;

  if (!bookId) {
    throw new ApiError(400, 'Book ID is required');
  }

  const book = await Book.findById(bookId);

  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  if (book.isFree) {
    throw new ApiError(400, 'This book is free. No purchase needed.');
  }

  // Check if already purchased
  const user = await User.findById(req.user.id);
  if (user.purchasedBooks.some((pid) => pid.toString() === bookId)) {
    throw new ApiError(400, 'You have already purchased this book');
  }

  let couponResult = null;
  if (couponCode) {
    couponResult = await validateCouponForAmount({
      code: couponCode,
      amount: book.price,
      userId: req.user.id,
    });
  }

  const finalAmount = couponResult?.finalAmount ?? book.price;
  const discountAmount = couponResult?.discountAmount ?? 0;
  const couponId = couponResult?.coupon?._id ?? null;

  const existingOrder = await Order.findOne({
    user: req.user.id,
    book: bookId,
    status: 'created',
  }).sort({ createdAt: -1 });

  if (
    existingOrder &&
    existingOrder.amount === finalAmount &&
    existingOrder.discount === discountAmount &&
    String(existingOrder.coupon || '') === String(couponId || '')
  ) {
    return res.status(200).json(
      new ApiResponse(200, {
        orderId: existingOrder._id,
        razorpayOrderId: existingOrder.razorpayOrderId,
        originalAmount: existingOrder.originalAmount,
        amount: existingOrder.amount,
        discount: existingOrder.discount,
        currency: existingOrder.currency,
        couponCode: couponResult?.coupon?.code || null,
        keyId: process.env.RAZORPAY_KEY_ID,
      })
    );
  }

  if (existingOrder) {
    await Order.updateMany(
      { user: req.user.id, book: bookId, status: 'created' },
      { status: 'failed' }
    );
  }

  const razorpayOrder = await createRazorpayOrder(finalAmount);

  const order = await Order.create({
    user: req.user.id,
    book: bookId,
    originalAmount: book.price,
    amount: finalAmount,
    discount: discountAmount,
    coupon: couponId,
    currency: 'INR',
    razorpayOrderId: razorpayOrder.id,
  });

  res.status(201).json(
    new ApiResponse(201, {
      orderId: order._id,
      razorpayOrderId: razorpayOrder.id,
      originalAmount: book.price,
      amount: finalAmount,
      discount: discountAmount,
      currency: 'INR',
      couponCode: couponResult?.coupon?.code || null,
      keyId: process.env.RAZORPAY_KEY_ID,
    }, 'Order created')
  );
});

// @desc    Verify Razorpay payment
// @route   POST /api/orders/verify
const verifyPayment = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    throw new ApiError(400, 'Payment details are required');
  }

  const existing = await Order.findOne({ razorpayOrderId, user: req.user.id });
  if (!existing) {
    throw new ApiError(404, 'Order not found');
  }

  // Idempotency: if already paid, return as success
  if (existing.status === 'paid') {
    return res.status(200).json(
      new ApiResponse(200, { order: existing }, 'Payment already verified')
    );
  }

  if (existing.status !== 'created') {
    throw new ApiError(400, `Order is not payable (status: ${existing.status})`);
  }

  // Verify signature
  const isValid = verifyRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature
  );

  if (!isValid) {
    // Mark order as failed
    await Order.updateOne(
      { _id: existing._id, user: req.user.id, status: 'created' },
      { status: 'failed' }
    );
    throw new ApiError(400, 'Payment verification failed');
  }

  // Update order
  const order = await Order.findOneAndUpdate(
    { _id: existing._id, user: req.user.id, status: 'created' },
    {
      razorpayPaymentId,
      razorpaySignature,
      status: 'paid',
      paidAt: new Date(),
    },
    { returnDocument: 'after' }
  );

  if (!order) {
    throw new ApiError(409, 'Order could not be updated. Please retry.');
  }

  if (order.coupon) {
    await Coupon.findByIdAndUpdate(order.coupon, {
      $inc: { usedCount: 1 },
      $addToSet: { usedBy: req.user.id },
    });
  }

  // Add book to user's purchased list
  const user = await User.findByIdAndUpdate(req.user.id, {
    $addToSet: { purchasedBooks: order.book },
  }, { returnDocument: 'after' });

  // Calculate vendor commission if vendor book
  const book = await Book.findById(order.book).populate('vendor');
  if (book && book.vendor) {
    const Vendor = require('../models/Vendor');
    const vendor = await Vendor.findById(book.vendor._id || book.vendor);
    if (vendor) {
      const commissionRate = vendor.commissionRate || 30;
      const platformCut = Math.round(order.amount * commissionRate / 100);
      const vendorCut = order.amount - platformCut;

      await Order.findByIdAndUpdate(order._id, {
        vendor: vendor._id,
        platformCommission: platformCut,
        vendorEarning: vendorCut,
      });

      await Vendor.findByIdAndUpdate(vendor._id, {
        $inc: { totalSales: 1, totalEarnings: vendorCut },
      });
    }
  }

  // Send purchase receipt email (fire-and-forget)
  if (book && user) {
    sendPurchaseReceipt(order, user, book).catch(() => {});
  }

  // In-app notifications
  notifyPurchaseSuccess(req.user.id, book?.title || 'Book');
  if (book?.vendor) {
    const vendorId = book.vendor._id || book.vendor;
    const vendorEarning = order.vendorEarning || (order.amount - (order.platformCommission || 0));
    notifyNewSale(vendorId, book.title, vendorEarning);
  }

  res.status(200).json(
    new ApiResponse(200, { order }, 'Payment verified successfully')
  );
});

// @desc    Get user's orders
// @route   GET /api/orders
const getOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const [orders, total] = await Promise.all([
    Order.find({ user: req.user.id, status: 'paid' })
      .populate('book', 'title author slug coverImage price')
      .sort({ paidAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Order.countDocuments({ user: req.user.id, status: 'paid' }),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      orders,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    })
  );
});

// @desc    Get single order
// @route   GET /api/orders/:id
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findOne({
    _id: req.params.id,
    user: req.user.id,
  }).populate('book', 'title author slug coverImage price');

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  res.status(200).json(new ApiResponse(200, { order }));
});

module.exports = { createOrder, verifyPayment, getOrders, getOrderById };
