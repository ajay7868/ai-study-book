const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const { connectDB, disconnectDB, clearDB, seedUser } = require('./setup');
const SubscriptionPlan = require('../src/models/SubscriptionPlan');
const UserSubscription = require('../src/models/UserSubscription');

jest.setTimeout(30000);

const WEBHOOK_SECRET = 'whsec_test_subscriptions';
const KEY_SECRET = 'key_secret_test_subscriptions';
const DAY_MS = 24 * 60 * 60 * 1000;

const sign = (raw, secret = WEBHOOK_SECRET) => crypto.createHmac('sha256', secret).update(raw).digest('hex');

const sendWebhook = (payload, signature) => {
  const raw = JSON.stringify(payload);
  return request(app)
    .post('/api/orders/webhook')
    .set('Content-Type', 'application/json')
    .set('x-razorpay-signature', signature === undefined ? sign(raw) : signature)
    .send(raw);
};

const paymentEvent = (event, orderId, paymentId = 'pay_sub_1', extra = {}) => ({
  event,
  payload: { payment: { entity: { id: paymentId, order_id: orderId, ...extra } } },
});

let user;
let token;
let plan;

const seedPendingSubscription = async (razorpayOrderId, createdDaysAgo = 0) => {
  const startDate = new Date(Date.now() - createdDaysAgo * DAY_MS);
  return UserSubscription.create({
    user: user._id,
    plan: plan._id,
    status: 'pending',
    startDate,
    endDate: new Date(startDate.getTime() + plan.duration * DAY_MS),
    razorpayOrderId,
  });
};

beforeAll(async () => {
  process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
  process.env.RAZORPAY_KEY_SECRET = KEY_SECRET;
  await connectDB();
});

afterAll(async () => {
  await disconnectDB();
});

beforeEach(async () => {
  await clearDB();
  ({ user, token } = await seedUser('+919666666666'));
  plan = await SubscriptionPlan.create({
    name: 'Monthly',
    price: 19900,
    duration: 30,
    interval: 'monthly',
  });
});

describe('Razorpay webhook for subscriptions', () => {
  it('payment.captured activates a pending subscription and restarts its period', async () => {
    const sub = await seedPendingSubscription('order_sub_1', 3);

    const res = await sendWebhook(paymentEvent('payment.captured', 'order_sub_1'));

    expect(res.statusCode).toBe(200);
    expect(res.body.data).toMatchObject({ type: 'subscription', activated: true, alreadyActive: false });
    const updated = await UserSubscription.findById(sub._id);
    expect(updated.status).toBe('active');
    expect(updated.razorpayPaymentId).toBe('pay_sub_1');
    expect(updated.paidAt).toBeInstanceOf(Date);
    expect(Math.abs(updated.startDate - updated.paidAt)).toBeLessThan(1000);
    expect(updated.endDate - updated.startDate).toBe(30 * DAY_MS);

    const me = await request(app).get('/api/subscriptions/me').set('Authorization', `Bearer ${token}`);
    expect(me.body.data.isSubscribed).toBe(true);
  });

  it('order.paid activates too, and repeated deliveries change nothing', async () => {
    const sub = await seedPendingSubscription('order_sub_2');
    const orderPaid = {
      event: 'order.paid',
      payload: {
        order: { entity: { id: 'order_sub_2' } },
        payment: { entity: { id: 'pay_sub_2', order_id: 'order_sub_2' } },
      },
    };

    const first = await sendWebhook(orderPaid);
    expect(first.body.data.activated).toBe(true);
    const afterFirst = await UserSubscription.findById(sub._id);

    const again = await sendWebhook(orderPaid);
    const captured = await sendWebhook(paymentEvent('payment.captured', 'order_sub_2', 'pay_sub_2'));
    expect(again.body.data.alreadyActive).toBe(true);
    expect(captured.body.data.alreadyActive).toBe(true);

    const afterAll = await UserSubscription.findById(sub._id);
    expect(afterAll.paidAt.getTime()).toBe(afterFirst.paidAt.getTime());
    expect(afterAll.endDate.getTime()).toBe(afterFirst.endDate.getTime());
    expect(await UserSubscription.countDocuments({ user: user._id, status: 'active' })).toBe(1);
  });

  it('concurrent deliveries activate exactly once', async () => {
    const sub = await seedPendingSubscription('order_sub_3');
    const results = await Promise.all([1, 2, 3].map(() => sendWebhook(paymentEvent('payment.captured', 'order_sub_3'))));
    expect(results.filter((r) => r.body.data.activated && !r.body.data.alreadyActive)).toHaveLength(1);
    expect((await UserSubscription.findById(sub._id)).status).toBe('active');
  });

  it('rejects a bad or missing signature and leaves the subscription pending', async () => {
    const sub = await seedPendingSubscription('order_sub_4');
    const payload = paymentEvent('payment.captured', 'order_sub_4');

    const wrongSecret = await sendWebhook(payload, sign(JSON.stringify(payload), KEY_SECRET));
    const missing = await sendWebhook(payload, '');
    const tampered = await sendWebhook(
      paymentEvent('payment.captured', 'order_sub_4', 'pay_other'),
      sign(JSON.stringify(payload))
    );

    [wrongSecret, missing, tampered].forEach((res) => expect(res.statusCode).toBe(400));
    expect((await UserSubscription.findById(sub._id)).status).toBe('pending');
  });

  it('payment.failed fails a pending subscription; a later capture on the same order still activates it', async () => {
    const sub = await seedPendingSubscription('order_sub_5');

    const failed = await sendWebhook(paymentEvent('payment.failed', 'order_sub_5', 'pay_fail', { error_code: 'BAD_REQUEST_ERROR' }));
    expect(failed.body.data).toMatchObject({ type: 'subscription', failed: true });
    let row = await UserSubscription.findById(sub._id);
    expect(row.status).toBe('expired');
    expect(row.failureReason).toBe('BAD_REQUEST_ERROR');

    const captured = await sendWebhook(paymentEvent('payment.captured', 'order_sub_5', 'pay_retry_ok'));
    expect(captured.body.data.activated).toBe(true);
    row = await UserSubscription.findById(sub._id);
    expect(row.status).toBe('active');
    expect(row.razorpayPaymentId).toBe('pay_retry_ok');
    expect(row.failedAt).toBeNull();
  });

  it('payment.failed never downgrades an active subscription', async () => {
    const sub = await seedPendingSubscription('order_sub_6');
    await sendWebhook(paymentEvent('payment.captured', 'order_sub_6'));
    const res = await sendWebhook(paymentEvent('payment.failed', 'order_sub_6', 'pay_late_fail'));
    expect(res.body.data.failed).toBe(false);
    expect((await UserSubscription.findById(sub._id)).status).toBe('active');
  });

  it('browser verify after the webhook reports already active without changing dates', async () => {
    await seedPendingSubscription('order_sub_7');
    await sendWebhook(paymentEvent('payment.captured', 'order_sub_7', 'pay_sub_7'));
    const before = await UserSubscription.findOne({ razorpayOrderId: 'order_sub_7' });

    const razorpaySignature = crypto.createHmac('sha256', KEY_SECRET).update('order_sub_7|pay_sub_7').digest('hex');
    const res = await request(app)
      .post('/api/subscriptions/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ razorpayOrderId: 'order_sub_7', razorpayPaymentId: 'pay_sub_7', razorpaySignature });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('Subscription already active');
    const after = await UserSubscription.findOne({ razorpayOrderId: 'order_sub_7' });
    expect(after.endDate.getTime()).toBe(before.endDate.getTime());
  });

  it('browser verify first, then webhook, is a no-op for the webhook', async () => {
    await seedPendingSubscription('order_sub_8');
    const razorpaySignature = crypto.createHmac('sha256', KEY_SECRET).update('order_sub_8|pay_sub_8').digest('hex');
    const verify = await request(app)
      .post('/api/subscriptions/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ razorpayOrderId: 'order_sub_8', razorpayPaymentId: 'pay_sub_8', razorpaySignature });
    expect(verify.statusCode).toBe(200);
    expect(verify.body.message).toBe('Subscription activated!');

    const hook = await sendWebhook(paymentEvent('payment.captured', 'order_sub_8', 'pay_sub_8'));
    expect(hook.body.data.alreadyActive).toBe(true);
  });

  it('ignores unknown orders and unrelated events', async () => {
    const unknown = await sendWebhook(paymentEvent('payment.captured', 'order_nobody'));
    expect(unknown.statusCode).toBe(200);
    expect(unknown.body.data).toMatchObject({ type: 'unknown', activated: false });

    const refund = await sendWebhook({ event: 'refund.created', payload: {} });
    expect(refund.body.data.ignored).toBe(true);
  });
});
