const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedAdmin,
  seedUser,
  seedVendor,
  seedCategory,
} = require('./setup');
const Book = require('../src/models/Book');
const Vendor = require('../src/models/Vendor');
const AIUsage = require('../src/models/AIUsage');

jest.setTimeout(30000);

describe('Launch readiness regression fixes', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    await clearDB();
  });

  it('rejects binary TXT and spoofed PDF uploads on /api/books with 400 and cleans temp files', async () => {
    const { token: adminToken } = await seedAdmin();
    const category = await seedCategory('Upload Validation');
    const txtPath = path.join(os.tmpdir(), `binary-${process.pid}.txt`);
    const spoofPath = path.join(os.tmpdir(), `spoof-${process.pid}.pdf`);
    fs.writeFileSync(txtPath, Buffer.from([0x50, 0x4b, 0x00, 0x01, 0x02, 0xff, 0x00, 0x00]));
    fs.writeFileSync(spoofPath, 'NOT_A_PDF_HEADER');

    try {
      const txtRes = await request(app)
        .post('/api/books')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('title', 'Binary TXT')
        .field('author', 'Tester')
        .field('category', category._id.toString())
        .attach('pdfFile', txtPath, { contentType: 'text/plain' });

      expect(txtRes.statusCode).toBe(400);
      expect(txtRes.body.success).toBe(false);
      expect(txtRes.body.message).toMatch(/invalid txt/i);

      const spoofRes = await request(app)
        .post('/api/books')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('title', 'Spoofed PDF')
        .field('author', 'Tester')
        .field('category', category._id.toString())
        .attach('pdfFile', spoofPath, { contentType: 'application/pdf' });

      expect(spoofRes.statusCode).toBe(400);
      expect(spoofRes.body.message).toMatch(/invalid pdf/i);
    } finally {
      fs.rmSync(txtPath, { force: true });
      fs.rmSync(spoofPath, { force: true });
    }
  });

  it('returns 503 and burns zero quota when GEMINI_API_KEY is a placeholder', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'your_gemini_api_key_placeholder';
    try {
      const { user, token } = await seedUser('+919666666661');
      const category = await seedCategory('AI Placeholder');
      const book = await Book.create({
        title: 'AI Placeholder Book',
        author: 'Author',
        category: category._id,
        pdfFile: '/tmp/missing-placeholder-ai.pdf',
        totalPages: 5,
        isFree: true,
        isPublished: true,
      });

      const res = await request(app)
        .post('/api/ai/explain')
        .set('Authorization', `Bearer ${token}`)
        .send({ bookId: book._id.toString(), pageNumber: 1, concept: 'Entropy' });

      expect(res.statusCode).toBe(503);
      expect(res.body.message).toMatch(/not configured/i);
      const usage = await AIUsage.findOne({ user: user._id });
      expect(usage?.requestCount || 0).toBe(0);
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('handles regex metacharacters in doubt questions safely without 500', async () => {
    const { token } = await seedUser('+919666666662');
    const category = await seedCategory('Doubt Regex');
    const book = await Book.create({
      title: 'Regex Safety Book',
      author: 'Author',
      category: category._id,
      pdfFile: '/tmp/missing-regex-book.pdf',
      totalPages: 5,
      isFree: true,
      isPublished: true,
    });

    const res = await request(app)
      .post(`/api/doubts/${book._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ pageNumber: 1, question: 'Why does [f(x)*] fail (test)?' });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('encrypts vendor bankDetails on PUT /api/vendor/me', async () => {
    const { vendor, token } = await seedVendor();
    const res = await request(app)
      .put('/api/vendor/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bankDetails: {
          accountHolderName: 'Publisher Name',
          accountNumber: '987654321098',
          ifscCode: 'HDFC0001234',
          upiId: 'pub@okhdfcbank',
        },
      });

    expect(res.statusCode).toBe(200);
    const rawDoc = await Vendor.collection.findOne({ _id: vendor._id });
    expect(rawDoc.bankDetails.accountNumber).not.toBe('987654321098');
    expect(rawDoc.bankDetails.accountNumber).toContain(':');
  });
});
