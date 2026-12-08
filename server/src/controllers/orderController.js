const Order = require('../models/Order');
const Book = require('../models/Book');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { createRazorpayOrder, verifyRazorpaySignature, verifyRazorpayWebhook } = require('../services/paymentService');
const { activateSubscriptionPayment, failSubscriptionPayment } = require('../services/subscriptionPaymentService');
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

const grantPurchasedBook = async (userId, bookId) => {
  await User.updateOne({ _id: userId }, { $addToSet: { purchasedBooks: bookId } });
};

const clearBookRevoke = async (userId, bookId) => {
  await User.updateOne({ _id: userId }, { $pull: { revokedBooks: bookId } });
};

const paymentStateFor = (status) => {
  if (status === 'paid') return 'paid';
  if (status === 'failed' || status === 'refunded') return 'failed';
  return 'pending';
};

const withPaymentState = (order) => {
  const plain = order.toObject ? order.toObject() : { ...order };
  plain.paymentState = paymentStateFor(plain.status);
  return plain;
};

const applyPaidSideEffects = async (order) => {
  if (order.coupon) {
    await Coupon.findByIdAndUpdate(order.coupon, {
      $inc: { usedCount: 1 },
      $addToSet: { usedBy: order.user },
    });
  }

  const user = await User.findById(order.user);
  const book = await Book.findById(order.book).populate('vendor');
  if (book && book.vendor) {
    const Vendor = require('../models/Vendor');
    const vendor = await Vendor.findById(book.vendor._id || book.vendor);
    if (vendor) {
      const commissionRate = vendor.commissionRate || 30;
      const platformCut = Math.round(order.amount * commissionRate / 100);
      const vendorCut = order.amount - platformCut;
      order = await Order.findByIdAndUpdate(order._id, {
        vendor: vendor._id,
        platformCommission: platformCut,
        vendorEarning: vendorCut,
      }, { returnDocument: 'after' });
      await Vendor.findByIdAndUpdate(vendor._id, {
        $inc: { totalSales: 1, totalEarnings: vendorCut },
      });
    }
  }

  if (book && user) {
    sendPurchaseReceipt(order, user, book).catch(() => {});
  }
  notifyPurchaseSuccess(order.user, book?.title || 'Book');
  if (book?.vendor) {
    const vendorId = book.vendor._id || book.vendor;
    const vendorEarning = order.vendorEarning || (order.amount - (order.platformCommission || 0));
    notifyNewSale(vendorId, book.title, vendorEarning);
  }
  return order;
};

// Marks the order paid once, then always ensures the book is on the user.
const unlockPaidOrder = async ({ razorpayOrderId, razorpayPaymentId, razorpaySignature, userId }) => {
  const query = { razorpayOrderId };
  if (userId) query.user = userId;
  const existing = await Order.findOne(query);
  if (!existing) return null;

  if (existing.status === 'paid') {
    await grantPurchasedBook(existing.user, existing.book);
    return { order: existing, alreadyPaid: true };
  }

  if (existing.status !== 'created') {
    return { order: existing, blocked: true };
  }

  const order = await Order.findOneAndUpdate(
    { _id: existing._id, status: 'created' },
    {
      razorpayPaymentId,
      razorpaySignature,
      status: 'paid',
      paidAt: new Date(),
    },
    { returnDocument: 'after' }
  );

  if (!order) {
    const again = await Order.findById(existing._id);
    if (again) await grantPurchasedBook(again.user, again.book);
    return { order: again, alreadyPaid: true };
  }

  await grantPurchasedBook(order.user, order.book);
  await clearBookRevoke(order.user, order.book);
  const finished = await applyPaidSideEffects(order);
  return { order: finished || order, alreadyPaid: false };
};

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

  if (existing.status === 'paid') {
    await grantPurchasedBook(existing.user, existing.book);
    return res.status(200).json(
      new ApiResponse(200, { order: existing }, 'Payment already verified')
    );
  }

  if (existing.status !== 'created') {
    throw new ApiError(400, `Order is not payable (status: ${existing.status})`);
  }

  const isValid = verifyRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature
  );

  if (!isValid) {
    await Order.updateOne(
      { _id: existing._id, user: req.user.id, status: 'created' },
      { status: 'failed' }
    );
    throw new ApiError(400, 'Payment verification failed');
  }

  const result = await unlockPaidOrder({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    userId: req.user.id,
  });

  if (!result || !result.order) {
    throw new ApiError(409, 'Order could not be updated. Please retry.');
  }
  if (result.blocked) {
    throw new ApiError(400, `Order is not payable (status: ${result.order.status})`);
  }

  res.status(200).json(
    new ApiResponse(200, { order: result.order }, result.alreadyPaid ? 'Payment already verified' : 'Payment verified successfully')
  );
});

const PAID_EVENTS = new Set(['payment.captured', 'order.paid']);

// @desc    Razorpay webhook — unlock the book or activate the subscription even if the
//          browser never calls verify. One URL serves both; the Razorpay order id decides.
//          Dashboard events: payment.captured, order.paid, payment.failed.
// @route   POST /api/orders/webhook
const razorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
  if (!verifyRazorpayWebhook(raw, signature)) {
    throw new ApiError(400, 'Invalid webhook signature');
  }

  let event;
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch {
    throw new ApiError(400, 'Invalid webhook payload');
  }

  const isPaid = PAID_EVENTS.has(event.event);
  if (!isPaid && event.event !== 'payment.failed') {
    return res.status(200).json(new ApiResponse(200, { ignored: true }));
  }

  const payment = event.payload?.payment?.entity;
  const orderEntity = event.payload?.order?.entity;
  const razorpayOrderId = payment?.order_id || orderEntity?.id;
  const razorpayPaymentId = payment?.id || null;
  if (!razorpayOrderId) {
    return res.status(200).json(new ApiResponse(200, { ignored: true }));
  }

  if (!isPaid) {
    // Book orders stay retryable via /:id/retry; only pending subscriptions are failed.
    const failed = await failSubscriptionPayment({
      razorpayOrderId,
      reason: payment?.error_code || 'payment_failed',
    });
    return res.status(200).json(new ApiResponse(200, {
      type: failed ? 'subscription' : 'unknown',
      failed: !!failed?.failed,
    }));
  }

  const result = await unlockPaidOrder({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature: signature,
  });
  if (result) {
    return res.status(200).json(new ApiResponse(200, {
      type: 'order',
      unlocked: !result.blocked,
      alreadyPaid: !!result.alreadyPaid,
    }));
  }

  const sub = await activateSubscriptionPayment({ razorpayOrderId, razorpayPaymentId });
  res.status(200).json(new ApiResponse(200, {
    type: sub ? 'subscription' : 'unknown',
    activated: !!sub && !sub.blocked,
    alreadyActive: !!sub?.alreadyActive,
  }));
});

// @desc    Get user's orders
// @route   GET /api/orders
const getOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const [orders, total] = await Promise.all([
    Order.find({ user: req.user.id })
      .populate('book', 'title author slug coverImage price')
      .sort({ paidAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Order.countDocuments({ user: req.user.id }),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      orders: orders.map(withPaymentState),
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

  res.status(200).json(new ApiResponse(200, { order: withPaymentState(order) }));
});

const retryPayment = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user.id });
  if (!order) throw new ApiError(404, 'Order not found');

  if (order.status === 'paid') {
    await grantPurchasedBook(order.user, order.book);
    return res.status(200).json(new ApiResponse(200, {
      orderId: order._id,
      razorpayOrderId: order.razorpayOrderId,
      alreadyPaid: true,
      paymentState: 'paid',
    }, 'Order already paid'));
  }

  if (order.status === 'refunded') {
    throw new ApiError(400, 'This order cannot be retried');
  }

  const razorpayOrder = await createRazorpayOrder(order.amount);
  order.razorpayOrderId = razorpayOrder.id;
  order.status = 'created';
  order.razorpayPaymentId = null;
  order.razorpaySignature = null;
  await order.save();

  res.status(200).json(new ApiResponse(200, {
    orderId: order._id,
    razorpayOrderId: razorpayOrder.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    alreadyPaid: false,
    paymentState: 'pending',
  }, 'Payment retry started'));
});

const revokeOrderAccess = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  await User.updateOne(
    { _id: order.user },
    { $pull: { purchasedBooks: order.book }, $addToSet: { revokedBooks: order.book } }
  );
  res.status(200).json(new ApiResponse(200, {
    orderId: order._id,
    bookId: order.book,
  }, 'Access revoked'));
});

const adminUnlockOrder = asyncHandler(async (req, res) => {
  const existing = await Order.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Order not found');
  if (existing.status === 'refunded') {
    throw new ApiError(400, 'Refunded orders cannot be unlocked');
  }

  if (existing.status === 'paid') {
    await grantPurchasedBook(existing.user, existing.book);
    await clearBookRevoke(existing.user, existing.book);
    return res.status(200).json(new ApiResponse(200, {
      order: withPaymentState(existing),
      alreadyPaid: true,
    }, 'Book already unlocked'));
  }

  const order = await Order.findOneAndUpdate(
    { _id: existing._id, status: { $in: ['created', 'failed'] } },
    { status: 'paid', paidAt: new Date() },
    { returnDocument: 'after' }
  );
  if (!order) {
    const again = await Order.findById(existing._id);
    if (again) {
      await grantPurchasedBook(again.user, again.book);
      await clearBookRevoke(again.user, again.book);
    }
    return res.status(200).json(new ApiResponse(200, {
      order: again ? withPaymentState(again) : null,
      alreadyPaid: true,
    }, 'Book already unlocked'));
  }

  await grantPurchasedBook(order.user, order.book);
  await clearBookRevoke(order.user, order.book);
  const finished = await applyPaidSideEffects(order);
  res.status(200).json(new ApiResponse(200, {
    order: withPaymentState(finished || order),
    alreadyPaid: false,
  }, 'Order marked paid'));
});

module.exports = {
  createOrder,
  verifyPayment,
  razorpayWebhook,
  getOrders,
  getOrderById,
  retryPayment,
  revokeOrderAccess,
  adminUnlockOrder,
};
