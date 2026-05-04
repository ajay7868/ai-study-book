jest.mock('../src/services/paymentService', () => ({
  createRazorpayOrder: jest.fn().mockResolvedValue({ id: 'rzp_order_test_123' }),
  verifyRazorpaySignature: jest.fn().mockReturnValue(true),
}));

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');

const Book = require('../src/models/Book');
const Coupon = require('../src/models/Coupon');
const Order = require('../src/models/Order');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedCategory,
  seedUser,
} = require('./setup');

describe('Order coupon flow', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    await clearDB();
  });

  it('creates a discounted order, verifies payment, and blocks coupon reuse', async () => {
    const { user, token } = await seedUser();
    const category = await seedCategory();

    const book = await Book.create({
      title: 'Signals & Systems',
      author: 'A. Author',
      description: 'Test paid book',
      category: category._id,
      pdfFile: '/tmp/signals.pdf',
      totalPages: 20,
      previewPages: 3,
      isFree: false,
      price: 10000,
      isPublished: true,
    });

    const coupon = await Coupon.create({
      code: 'SAVE20',
      discountType: 'percentage',
      discountValue: 20,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      isActive: true,
    });

    const createRes = await request(app)
      .post('/api/orders/create')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bookId: book._id.toString(),
        couponCode: 'save20',
      });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.originalAmount).toBe(10000);
    expect(createRes.body.data.amount).toBe(8000);
    expect(createRes.body.data.discount).toBe(2000);
    expect(createRes.body.data.couponCode).toBe('SAVE20');

    const createdOrder = await Order.findOne({
      user: user._id,
      book: book._id,
    });

    expect(createdOrder).not.toBeNull();
    expect(createdOrder.originalAmount).toBe(10000);
    expect(createdOrder.amount).toBe(8000);
    expect(createdOrder.discount).toBe(2000);
    expect(createdOrder.coupon.toString()).toBe(coupon._id.toString());

    const verifyRes = await request(app)
      .post('/api/orders/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({
        razorpayOrderId: 'rzp_order_test_123',
        razorpayPaymentId: 'pay_test_123',
        razorpaySignature: 'signature_test_123',
      });

    expect(verifyRes.statusCode).toBe(200);

    const updatedCoupon = await Coupon.findById(coupon._id);
    expect(updatedCoupon.usedCount).toBe(1);
    expect(updatedCoupon.usedBy.map((id) => id.toString())).toContain(user._id.toString());

    const reusedCouponRes = await request(app)
      .post('/api/coupons/validate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: 'SAVE20',
        bookId: book._id.toString(),
      });

    expect(reusedCouponRes.statusCode).toBe(400);
    expect(reusedCouponRes.body.message).toMatch(/already used/i);
  });

  it('rejects invalid book ids before hitting the controller', async () => {
    const { token } = await seedUser('+919123123123');

    const res = await request(app)
      .post('/api/orders/create')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bookId: new mongoose.Types.ObjectId().toString(),
        couponCode: 'ab',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/between 3 and 20 characters/i);
  });
});
