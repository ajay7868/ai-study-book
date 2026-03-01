const request = require('supertest');

// Load env before app
require('dotenv').config();
const app = require('../src/app');
const mongoose = require('mongoose');

let server;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/bookreader-test');
});

afterAll(async () => {
  await mongoose.connection.close();
});

// ============ Health Check ============
describe('GET /api/health', () => {
  it('should return 200 with database status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
    expect(res.body.uptime).toBeDefined();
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
      .send({ email: 'admin@bookreader.com', password: 'admin123456' });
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
