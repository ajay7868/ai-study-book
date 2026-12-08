const request = require('supertest');
const app = require('../src/app');
const { connectDB, disconnectDB, seedUser, seedCategory } = require('./setup');
const AIUsage = require('../src/models/AIUsage');
const BookPageText = require('../src/models/BookPageText');
const { consumeAiQuota } = require('../src/middleware/aiQuota');
const { getPageText } = require('../src/services/bookTextIndexService');
const Book = require('../src/models/Book');
const UserSubscription = require('../src/models/UserSubscription');
const SubscriptionPlan = require('../src/models/SubscriptionPlan');

jest.setTimeout(30000);

let userToken, userId, book;

beforeAll(async () => {
  await connectDB();
  const user = await seedUser('+919777777777');
  userToken = user.token;
  userId = user.user._id;

  const category = await seedCategory('AI Test Cat');
  book = await Book.create({
    title: 'AI Test Book',
    author: 'Test',
    category: category._id,
    pdfFile: '/tmp/test.pdf',
    totalPages: 5,
    isFree: true,
    isPublished: true,
    approvalStatus: 'approved',
  });
});

afterAll(async () => {
  await disconnectDB();
});

describe('AI Usage/Quota Check', () => {
  it('should return usage stats for free user', async () => {
    const res = await request(app)
      .get('/api/ai/usage')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.tier).toBe('free');
    expect(res.body.data.daily.limit).toBe(3);
    expect(res.body.data.daily.used).toBe(0);
    expect(res.body.data.daily.remaining).toBe(3);
    expect(res.body.data.features).toBeDefined();
    expect(res.body.data.daily.resetsAt).toBeDefined();
  });

  it('should return allowed features for free tier', async () => {
    const res = await request(app)
      .get('/api/ai/usage')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.body.data.features).toContain('ask');
    expect(res.body.data.features).toContain('summarize');
    expect(res.body.data.features).not.toContain('quiz');
    expect(res.body.data.features).not.toContain('flashcards');
    expect(res.body.data.features).not.toContain('translate');
  });
});

describe('AI Feature Gating', () => {
  it('should block free user from quiz (subscribed-only feature)', async () => {
    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), pageNumber: 1 });
    expect(res.statusCode).toBe(403);
    expect(res.body.message).toContain('subscribed');
  });

  it('should block free user from flashcards', async () => {
    const res = await request(app)
      .post('/api/ai/flashcards')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), pageNumber: 1 });
    expect(res.statusCode).toBe(403);
  });

  it('should block free user from translate', async () => {
    const res = await request(app)
      .post('/api/ai/translate')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), pageNumber: 1 });
    expect(res.statusCode).toBe(403);
  });

  it('should allow free user to use explain (free-tier feature)', async () => {
    const res = await request(app)
      .post('/api/ai/explain')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), pageNumber: 1, text: 'test passage' });
    expect(res.statusCode).not.toBe(403);
    expect(res.statusCode).not.toBe(429);
  });
});

describe('AI Quota Enforcement', () => {
  beforeEach(async () => {
    await AIUsage.deleteMany({ user: userId });
  });

  it('does not burn quota when the model is not called', async () => {
    const res = await request(app)
      .post('/api/ai/explain')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), pageNumber: 1, text: 'test passage' });

    expect(res.statusCode).not.toBe(200);
    const usage = await AIUsage.findOne({ user: userId });
    expect(usage?.requestCount || 0).toBe(0);
  });

  it('should block when daily quota is exhausted', async () => {
    // Manually set usage to limit
    const today = new Date().toISOString().split('T')[0];
    await AIUsage.findOneAndUpdate(
      { user: userId, date: today },
      { $set: { requestCount: 3 } },
      { upsert: true }
    );

    const res = await request(app)
      .post('/api/ai/explain')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), pageNumber: 1, text: 'blocked' });
    expect(res.statusCode).toBe(429);
    expect(res.body.message).toContain('Daily AI limit reached');
  });

  it('counts a successful call once via a single upsert', async () => {
    await consumeAiQuota(userId, 'explain');
    await consumeAiQuota(userId, 'explain');
    const rows = await AIUsage.find({ user: userId });
    expect(rows).toHaveLength(1);
    expect(rows[0].requestCount).toBe(2);
    expect(rows[0].breakdown.explain).toBe(2);
  });

  it('reads stored page text instead of the PDF', async () => {
    const fs = require('fs');
    await BookPageText.create({
      book: book._id,
      bookVersion: book.pdfVersion || 1,
      pageNumber: 1,
      text: 'Ohm law for the exam',
    });
    const spy = jest.spyOn(fs, 'readFileSync');
    const text = await getPageText(book, 1);
    expect(text).toBe('Ohm law for the exam');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('should include quota info in usage endpoint after requests', async () => {
    const today = new Date().toISOString().split('T')[0];
    await AIUsage.findOneAndUpdate(
      { user: userId, date: today },
      { $set: { requestCount: 2, 'breakdown.ask': 1, 'breakdown.explain': 1 } },
      { upsert: true }
    );

    const res = await request(app)
      .get('/api/ai/usage')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.daily.used).toBe(2);
    expect(res.body.data.daily.remaining).toBe(1);
    expect(res.body.data.breakdown.ask).toBe(1);
    expect(res.body.data.breakdown.explain).toBe(1);
  });
});

describe('Subscribed User Tier', () => {
  let subscribedToken, subscribedUserId;

  beforeAll(async () => {
    const sub = await seedUser('+919888888877');
    subscribedToken = sub.token;
    subscribedUserId = sub.user._id;

    // Create a subscription plan
    const plan = await SubscriptionPlan.create({
      name: 'Monthly',
      price: 9900,
      duration: 30,
      interval: 'monthly',
      features: ['unlimited_reading'],
    });

    // Create active subscription
    await UserSubscription.create({
      user: subscribedUserId,
      plan: plan._id,
      status: 'active',
      startDate: new Date(),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
  });

  it('should return subscribed tier with higher quota', async () => {
    const res = await request(app)
      .get('/api/ai/usage')
      .set('Authorization', `Bearer ${subscribedToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.tier).toBe('subscribed');
    expect(res.body.data.daily.limit).toBe(50);
  });

  it('should allow subscribed user access to quiz', async () => {
    const res = await request(app)
      .post('/api/ai/quiz')
      .set('Authorization', `Bearer ${subscribedToken}`)
      .send({ bookId: book._id.toString(), pageNumber: 1 });
    // Should not be 403 (feature blocked)
    expect(res.statusCode).not.toBe(403);
    expect(res.statusCode).not.toBe(429);
  });

  it('should allow subscribed user access to translate', async () => {
    const res = await request(app)
      .post('/api/ai/translate')
      .set('Authorization', `Bearer ${subscribedToken}`)
      .send({ bookId: book._id.toString(), pageNumber: 1 });
    expect(res.statusCode).not.toBe(403);
  });
});
