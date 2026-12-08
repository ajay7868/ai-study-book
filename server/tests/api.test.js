const request = require('supertest');

// Load env before app
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';
process.env.NODE_ENV = process.env.NODE_ENV || 'test';

// Atlas/local startups can be slow; avoid flaky 5s defaults.
jest.setTimeout(30000);

const app = require('../src/app');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const Admin = require('../src/models/Admin');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Book = require('../src/models/Book');
const { generateToken } = require('../src/services/tokenService');

let server;
let mongod;

beforeAll(async () => {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    mongod = await MongoMemoryServer.create({
      instance: { ip: '127.0.0.1' },
    });
  }

  // See tests/setup.js: mongodb >= 7.9 needs the os adapter passed in under Jest.
  const { OPTIONS } = require('mongodb/lib/connection_string');
  await mongoose.connect(mongoUri || mongod.getUri(), {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    ...('runtimeAdapters' in OPTIONS ? { runtimeAdapters: { os: require('os') } } : {}),
  });

  // Minimal seed so tests aren't dependent on external DB state.
  await Admin.deleteMany({});
  await Admin.create({
    email: 'admin@bookreader.com',
    password: 'admin12345678',
    name: 'Admin',
    role: 'admin',
  });
});

afterAll(async () => {
  await mongoose.connection.close();
  if (mongod) {
    await mongod.stop();
  }
});

// ============ Health Check ============
describe('GET /api/health', () => {
  it('should return 200 with minimal info (public)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('OK');
    // Should NOT expose internals without secret header
    expect(res.body.database).toBeUndefined();
    expect(res.body.uptime).toBeUndefined();
    expect(res.body.memory).toBeUndefined();
  });
});

// ============ Auth Routes ============
describe('Auth API', () => {
  it('POST /api/auth/send-otp - should reject invalid phone', async () => {
    const res = await request(app)
      .post('/api/auth/send-otp')
      .send({ phone: '12345' });
    expect(res.statusCode).toBe(400);
  });

  it('POST /api/auth/send-otp - should accept valid phone', async () => {
    const res = await request(app)
      .post('/api/auth/send-otp')
      .send({ phone: '+919999999999' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('POST /api/auth/verify-otp - should reject missing fields', async () => {
    const res = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: '+919999999999' });
    expect(res.statusCode).toBe(400);
  });

  it('POST /api/auth/admin/login - should reject wrong credentials', async () => {
    const res = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'wrong@test.com', password: 'wrongpassword' });
    expect(res.statusCode).toBe(401);
  });

  it('POST /api/auth/admin/login - should accept valid admin', async () => {
    const res = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'admin@bookreader.com', password: 'admin12345678' });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  it('GET /api/auth/me - should reject without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });
});

// ============ Books & Categories ============
describe('Books API', () => {
  it('GET /api/books - should return book list', async () => {
    const res = await request(app).get('/api/books');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.books).toBeDefined();
    expect(res.body.data.pagination).toBeDefined();
  });

  it('GET /api/categories - should return categories', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.categories).toBeDefined();
  });
});

// ============ Protected Routes ============
describe('Protected Routes', () => {
  it('GET /api/favorites - should reject without auth', async () => {
    const res = await request(app).get('/api/favorites');
    expect(res.statusCode).toBe(401);
  });

  it('GET /api/orders - should reject without auth', async () => {
    const res = await request(app).get('/api/orders');
    expect(res.statusCode).toBe(401);
  });

  it('POST /api/ai/ask - should reject without auth', async () => {
    const res = await request(app).post('/api/ai/ask').send({ question: 'test' });
    expect(res.statusCode).toBe(401);
  });
});

// ============ 404 ============
describe('404 Handler', () => {
  it('should return 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nonexistent');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

// ============ Sitemap ============
describe('Sitemap', () => {
  it('GET /sitemap.xml - should return XML', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('application/xml');
    expect(res.text).toContain('<urlset');
  });
});

// ============ AI Access Control ============
describe('AI Access Control', () => {
  it('should block AI summarization for paid pages beyond preview without purchase/subscription', async () => {
    await User.deleteMany({});
    await Category.deleteMany({});
    await Book.deleteMany({});

    const user = await User.create({ phone: '+919888888888' });
    const token = generateToken({ id: user._id, role: 'user' });

    const category = await Category.create({ name: 'Test Category', slug: 'test-category' });
    const book = await Book.create({
      title: 'Test Book',
      author: 'Test Author',
      description: 'Test',
      category: category._id,
      pdfFile: '/tmp/does-not-exist.pdf',
      totalPages: 10,
      previewPages: 1,
      isFree: false,
      price: 29900,
      isPublished: true,
    });

    const res = await request(app)
      .post('/api/ai/summarize')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookId: book._id.toString(), pageNumber: 2 });

    expect(res.statusCode).toBe(403);
  });
});
