const fs = require('fs');
const os = require('os');
const path = require('path');
const PDFDocument = require('pdfkit');
const request = require('supertest');
const app = require('../src/app');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedCategory,
} = require('./setup');
const Book = require('../src/models/Book');

jest.setTimeout(60000);

const PHONE = '+919810000111';
const DEV_OTP = '123456';
const pdfPath = path.join(os.tmpdir(), `student-path-${process.pid}.pdf`);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const writeOnePagePdf = (filePath) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ size: 'A4' });
  const out = fs.createWriteStream(filePath);
  doc.pipe(out);
  doc.text('Student path page one');
  doc.end();
  out.on('finish', resolve);
  out.on('error', reject);
});

const sendDevOtp = async (phone) => {
  const previousMode = process.env.OTP_MODE;
  const previousSid = process.env.TWILIO_ACCOUNT_SID;
  delete process.env.OTP_MODE;
  delete process.env.TWILIO_ACCOUNT_SID;
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  try {
    return await request(app).post('/api/auth/send-otp').send({ phone });
  } finally {
    log.mockRestore();
    if (previousMode === undefined) delete process.env.OTP_MODE;
    else process.env.OTP_MODE = previousMode;
    if (previousSid === undefined) delete process.env.TWILIO_ACCOUNT_SID;
    else process.env.TWILIO_ACCOUNT_SID = previousSid;
  }
};

describe('Student path gaps', () => {
  let token;
  let freeBook;
  let paidBook;

  beforeAll(async () => {
    await connectDB();
    await writeOnePagePdf(pdfPath);
  });

  beforeEach(async () => {
    await clearDB();
    const sent = await sendDevOtp(PHONE);
    expect(sent.statusCode).toBe(200);
    expect(sent.body.success).toBe(true);
    expect(JSON.stringify(sent.body)).not.toContain(DEV_OTP);

    const verified = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: PHONE, otp: DEV_OTP });
    expect(verified.statusCode).toBe(200);
    token = verified.body.data.token;
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(20);

    const category = await seedCategory('Student Path');
    freeBook = await Book.create({
      title: 'Kelvinstone Optics',
      author: 'Pathshala Team',
      description: 'Free regression book',
      category: category._id,
      pdfFile: pdfPath,
      totalPages: 2,
      previewPages: 2,
      isFree: true,
      price: 0,
      isPublished: true,
    });
    paidBook = await Book.create({
      title: 'Ordinary Algebra',
      author: 'Pathshala Team',
      description: 'Paid regression book',
      category: category._id,
      pdfFile: pdfPath,
      totalPages: 5,
      previewPages: 1,
      isFree: false,
      price: 5000,
      isPublished: true,
    });
  });

  afterAll(async () => {
    await disconnectDB();
    fs.rmSync(pdfPath, { force: true });
  });

  it('lists books, returns a title hit, and returns an empty list for nonsense', async () => {
    const listed = await request(app).get('/api/books').set(auth(token));
    expect(listed.statusCode).toBe(200);
    expect(listed.body.data.books.map((book) => book.title).sort()).toEqual([
      'Kelvinstone Optics',
      'Ordinary Algebra',
    ]);

    const hit = await request(app).get('/api/books').query({ search: 'Kelvinstone' }).set(auth(token));
    expect(hit.statusCode).toBe(200);
    expect(hit.body.data.books.map((book) => book.title)).toEqual(['Kelvinstone Optics']);
    expect(hit.body.data.pagination.total).toBe(1);

    const miss = await request(app).get('/api/books').query({ search: 'zzqxvnmnotitle' }).set(auth(token));
    expect(miss.statusCode).toBe(200);
    expect(miss.body.data.books).toEqual([]);
    expect(miss.body.data.pagination.total).toBe(0);
  });

  it('returns the book detail title', async () => {
    const res = await request(app).get(`/api/books/${freeBook._id}`).set(auth(token));
    expect(res.statusCode).toBe(200);
    expect(res.body.data.book.title).toBe('Kelvinstone Optics');
    expect(res.body.data.book.isPurchased).toBe(false);
  });

  it('renders reader page 1 and locks a paid page past the preview', async () => {
    const allowed = await request(app)
      .get(`/api/reader/${freeBook._id}/page/1`)
      .set(auth(token));
    expect(allowed.statusCode).toBe(200);
    expect(allowed.headers['content-type']).toMatch(/^image\//);
    expect(allowed.body.length).toBeGreaterThan(100);

    const locked = await request(app)
      .get(`/api/reader/${paidBook._id}/page/2`)
      .set(auth(token));
    expect(locked.statusCode).toBe(403);
    expect(locked.body.success).toBe(false);
  });

  it('saves the page the student is on', async () => {
    const saved = await request(app)
      .put(`/api/progress/${freeBook._id}`)
      .set(auth(token))
      .send({ pageNumber: 1 });
    expect(saved.statusCode).toBe(200);
    expect(saved.body.data.progress.lastPageRead).toBe(1);

    const loaded = await request(app)
      .get(`/api/progress/${freeBook._id}`)
      .set(auth(token));
    expect(loaded.statusCode).toBe(200);
    expect(loaded.body.data.progress.lastPageRead).toBe(1);
  });

  it('adds a bookmark and lists it on that page', async () => {
    const created = await request(app)
      .post(`/api/bookmarks/${freeBook._id}`)
      .set(auth(token))
      .send({ pageNumber: 1, label: 'Start' });
    expect(created.statusCode).toBe(201);
    expect(created.body.data.bookmarked).toBe(true);

    const listed = await request(app)
      .get(`/api/bookmarks/${freeBook._id}`)
      .set(auth(token));
    expect(listed.statusCode).toBe(200);
    expect(listed.body.data.bookmarks).toHaveLength(1);
    expect(listed.body.data.bookmarks[0].pageNumber).toBe(1);
  });
});
