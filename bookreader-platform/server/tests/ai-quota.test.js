const request = require('supertest');
const app = require('../src/app');
const { connectDB, disconnectDB, seedUser, seedCategory } = require('./setup');
const AIUsage = require('../src/models/AIUsage');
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
    expect(res.body.data.daily.limit).toBe(10);
    expect(res.body.data.daily.used).toBe(0);
    expect(res.body.data.daily.remaining).toBe(10);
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

  it('should allow free user to use define (free-tier feature)', async () => {
    // Define doesn't need bookId, just word — will hit Gemini API
    // Since we don't have real API key in tests, it will fail at AI service
    // but the quota check should PASS (not 403 or 429)
    const res = await request(app)
      .post('/api/ai/define')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), word: 'algorithm' });
    // Should NOT be 403 (feature blocked) or 429 (quota exceeded)
    expect(res.statusCode).not.toBe(403);
    expect(res.statusCode).not.toBe(429);
  });
});

describe('AI Quota Enforcement', () => {
  beforeEach(async () => {
    await AIUsage.deleteMany({ user: userId });
  });

  it('should track usage count after AI request', async () => {
    // Make a define request (allowed for free)
    await request(app)
      .post('/api/ai/define')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), word: 'test' });

    const usage = await AIUsage.findOne({ user: userId });
    expect(usage).toBeTruthy();
    expect(usage.requestCount).toBe(1);
    expect(usage.breakdown.define).toBe(1);
  });

  it('should block when daily quota is exhausted', async () => {
    // Manually set usage to limit
    const today = new Date().toISOString().split('T')[0];
    await AIUsage.findOneAndUpdate(
      { user: userId, date: today },
      { $set: { requestCount: 10 } },
      { upsert: true }
    );

    const res = await request(app)
      .post('/api/ai/define')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookId: book._id.toString(), word: 'blocked' });
    expect(res.statusCode).toBe(429);
    expect(res.body.message).toContain('Daily AI limit reached');
  });

  it('should include quota info in usage endpoint after requests', async () => {
    const today = new Date().toISOString().split('T')[0];
    await AIUsage.findOneAndUpdate(
      { user: userId, date: today },
      { $set: { requestCount: 3, 'breakdown.ask': 2, 'breakdown.define': 1 } },
      { upsert: true }
    );

    const res = await request(app)
      .get('/api/ai/usage')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.daily.used).toBe(3);
    expect(res.body.data.daily.remaining).toBe(7);
    expect(res.body.data.breakdown.ask).toBe(2);
    expect(res.body.data.breakdown.define).toBe(1);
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
