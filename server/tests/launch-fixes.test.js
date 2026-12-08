const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedUser,
  seedCategory,
} = require('./setup');
const Book = require('../src/models/Book');
const Note = require('../src/models/Note');
const Order = require('../src/models/Order');
const ReadingProgress = require('../src/models/ReadingProgress');
const User = require('../src/models/User');
const { shouldSkipGlobalIpLimit } = require('../src/middleware/rateLimiter');
const { withRenderSlot } = require('../src/services/pdfService');
const { PDF_RENDER_MAX_EFFECTIVE_SCALE, PDF_RENDER_QUERY_DPR_MAX } = require('../src/utils/constants');
const { generateOtp, sendOtpSms } = require('../src/services/otpService');

jest.setTimeout(30000);

describe('render and rate-limit guards', () => {
  it('keeps page bitmaps small and ignores a high client dpr', () => {
    expect(PDF_RENDER_QUERY_DPR_MAX).toBeLessThanOrEqual(1);
    expect(PDF_RENDER_MAX_EFFECTIVE_SCALE).toBeLessThanOrEqual(2);
  });

  it('does not put reader pages or progress saves in the shared IP bucket', () => {
    expect(shouldSkipGlobalIpLimit({ method: 'GET', originalUrl: '/api/reader/book/page/3?dpr=2' })).toBe(true);
    expect(shouldSkipGlobalIpLimit({ method: 'PUT', originalUrl: '/api/progress/bookid' })).toBe(true);
    expect(shouldSkipGlobalIpLimit({ method: 'POST', originalUrl: '/api/ai/ask' })).toBe(false);
    expect(shouldSkipGlobalIpLimit({ method: 'POST', originalUrl: '/api/auth/send-otp' })).toBe(false);
  });

  it('renders at most two pages at a time', async () => {
    let current = 0;
    let maxSeen = 0;
    const jobs = Array.from({ length: 4 }, () => withRenderSlot(async () => {
      current += 1;
      maxSeen = Math.max(maxSeen, current);
      await new Promise((resolve) => setTimeout(resolve, 20));
      current -= 1;
    }));
    await Promise.all(jobs);
    expect(maxSeen).toBeLessThanOrEqual(2);
  });
});

describe('production OTP', () => {
  const previous = {};

  afterEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.OTP_MODE = previous.OTP_MODE;
    process.env.TWILIO_ACCOUNT_SID = previous.TWILIO_ACCOUNT_SID;
  });

  it('keeps the fixed code outside production', () => {
    previous.OTP_MODE = process.env.OTP_MODE;
    delete process.env.OTP_MODE;
    process.env.NODE_ENV = 'test';
    expect(generateOtp()).toBe('123456');
  });

  it('does not pretend an SMS was sent in production without Twilio', async () => {
    previous.OTP_MODE = process.env.OTP_MODE;
    previous.TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
    process.env.NODE_ENV = 'production';
    process.env.OTP_MODE = 'random';
    process.env.TWILIO_ACCOUNT_SID = '';
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await expect(sendOtpSms('+919999999999', '654321')).rejects.toThrow(/SMS/);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('paid unlock, dashboard counts, and shared notes', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    await clearDB();
  });

  it('webhook adds the book when the order is already marked paid', async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test';
    const { user } = await seedUser('+919111111111');
    const category = await seedCategory('Paid');
    const book = await Book.create({
      title: 'Paid Physics',
      author: 'Pathshala',
      category: category._id,
      pdfFile: '/tmp/paid.pdf',
      totalPages: 10,
      previewPages: 1,
      isFree: false,
      price: 5000,
      isPublished: true,
    });
    await Order.create({
      user: user._id,
      book: book._id,
      amount: 5000,
      originalAmount: 5000,
      razorpayOrderId: 'order_wh_1',
      status: 'paid',
      paidAt: new Date(),
    });

    const payload = {
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_1', order_id: 'order_wh_1' } } },
    };
    const raw = JSON.stringify(payload);
    const signature = crypto.createHmac('sha256', 'whsec_test').update(raw).digest('hex');

    const res = await request(app)
      .post('/api/orders/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', signature)
      .send(raw);

    expect(res.statusCode).toBe(200);
    const updated = await User.findById(user._id);
    expect(updated.purchasedBooks.map((id) => id.toString())).toContain(book._id.toString());
  });

  it('counts every in-progress book and visited pages, not the highest page', async () => {
    const { user, token } = await seedUser('+919222222222');
    const category = await seedCategory('Count');
    const books = [];
    for (let i = 0; i < 7; i += 1) {
      books.push(await Book.create({
        title: `Book ${i}`,
        author: 'Pathshala',
        category: category._id,
        pdfFile: `/tmp/book-${i}.pdf`,
        totalPages: 100,
        previewPages: 1,
        isFree: true,
        price: 0,
        isPublished: true,
      }));
    }

    const save = await request(app)
      .put(`/api/progress/${books[0]._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ pageNumber: 1 });
    expect(save.statusCode).toBe(200);
    const jumped = await request(app)
      .put(`/api/progress/${books[0]._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ pageNumber: 80 });
    expect(jumped.statusCode).toBe(200);

    const progress = await ReadingProgress.findOne({ user: user._id, book: books[0]._id });
    expect(progress.totalPagesRead).toBe(2);

    for (let i = 1; i < books.length; i += 1) {
      await ReadingProgress.create({
        user: user._id,
        book: books[i]._id,
        lastPageRead: 1,
        totalPagesRead: 1,
        pagesVisited: [1],
        isCompleted: false,
      });
    }

    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.booksInProgress).toBe(7);
    expect(res.body.data.continueReading.length).toBeLessThanOrEqual(6);
    expect(res.body.data.summary.pagesRead).toBe(8);
    expect(res.body.data.summary.currentStreak).toBe(1);
  });

  it('does not return phone numbers on the shared notes library', async () => {
    const { user } = await seedUser('+919333333333');
    const category = await seedCategory('Notes');
    const book = await Book.create({
      title: 'Shared Notes Book',
      author: 'Pathshala',
      category: category._id,
      pdfFile: '/tmp/notes.pdf',
      totalPages: 5,
      isFree: true,
      isPublished: true,
    });
    await Note.create({
      user: user._id,
      book: book._id,
      pageNumber: 1,
      content: 'Public revision note',
      isShared: true,
      visibleTo: 'public',
    });

    const res = await request(app).get('/api/notes/library/shared');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.notes[0].user.name).toBe('Test User');
    expect(res.body.data.notes[0].user.phone).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('+919333333333');
  });
});
