const fs = require('fs');
const os = require('os');
const path = require('path');
const PDFDocument = require('pdfkit');
const request = require('supertest');
const app = require('../src/app');
const { connectDB, disconnectDB, clearDB, seedCategory, seedUser } = require('./setup');
const Book = require('../src/models/Book');
const BookPageText = require('../src/models/BookPageText');

jest.setTimeout(60000);

const pdfPath = path.join(os.tmpdir(), `reader-nav-${process.pid}.pdf`);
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

describe('Reader navigation', () => {
  let token;
  let freeBook;
  let paidBook;

  beforeAll(async () => {
    await connectDB();
    await writeOnePagePdf(pdfPath);
  });

  beforeEach(async () => {
    await clearDB();
    const seeded = await seedUser('+919810000222');
    token = seeded.token;
    const category = await seedCategory('Reader Nav');
    freeBook = await Book.create({
      title: 'Nav Free Optics',
      author: 'Pathshala Team',
      description: 'Free navigation book',
      category: category._id,
      pdfFile: pdfPath,
      totalPages: 2,
      previewPages: 2,
      isFree: true,
      price: 0,
      isPublished: true,
    });
    paidBook = await Book.create({
      title: 'Nav Paid Algebra',
      author: 'Pathshala Team',
      description: 'Paid navigation book',
      category: category._id,
      pdfFile: pdfPath,
      totalPages: 5,
      previewPages: 1,
      isFree: false,
      price: 5000,
      isPublished: true,
    });
    await BookPageText.create([
      {
        book: paidBook._id,
        bookVersion: 1,
        pageNumber: 1,
        text: 'photosynthesis in the accessible leaf',
      },
      {
        book: paidBook._id,
        bookVersion: 1,
        pageNumber: 3,
        text: 'photosynthesis xyzzy-locked-term in the dark',
      },
    ]);
  });

  afterAll(async () => {
    await disconnectDB();
    fs.rmSync(pdfPath, { force: true });
  });

  it('returns a search hit on an accessible page with a snippet', async () => {
    const res = await request(app)
      .get(`/api/reader/${paidBook._id}/search`)
      .query({ q: 'photosynthesis' })
      .set(auth(token));

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    const open = (res.body.data.results || []).find((row) => row.pageNumber === 1);
    expect(open).toBeTruthy();
    expect(open.locked).not.toBe(true);
    expect(open.snippet).toMatch(/accessible leaf/i);
  });

  it('does not include snippet text from a locked page', async () => {
    const res = await request(app)
      .get(`/api/reader/${paidBook._id}/search`)
      .query({ q: 'photosynthesis' })
      .set(auth(token));

    expect(res.statusCode).toBe(200);
    const locked = (res.body.data.results || []).find((row) => row.pageNumber === 3);
    expect(locked).toEqual(expect.objectContaining({ pageNumber: 3, locked: true }));
    expect(locked.snippet).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('xyzzy-locked-term');
  });

  it('rejects a page jump outside the book', async () => {
    const low = await request(app)
      .get(`/api/reader/${freeBook._id}/page/0`)
      .set(auth(token));
    expect(low.statusCode).toBe(400);
    expect(low.body.success).toBe(false);

    const high = await request(app)
      .get(`/api/reader/${freeBook._id}/page/99`)
      .set(auth(token));
    expect(high.statusCode).toBe(400);
    expect(high.body.success).toBe(false);
    expect(high.body.message).toMatch(/exceeds total pages/i);
  });

  it('does not reveal a missing PDF path when chapters cannot be read', async () => {
    freeBook.pdfFile = '/tmp/does-not-exist-nav.pdf';
    await freeBook.save();
    const res = await request(app)
      .get(`/api/reader/${freeBook._id}/chapters`)
      .set(auth(token));
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain('does-not-exist-nav');
  });

  it('returns an empty chapter list when the PDF has no outline', async () => {
    const res = await request(app)
      .get(`/api/reader/${freeBook._id}/chapters`)
      .set(auth(token));

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.chapters).toEqual([]);
  });

  it('returns positioned text items for an accessible page and hides locked page text', async () => {
    const open = await request(app)
      .get(`/api/reader/${freeBook._id}/page/1/text-layer`)
      .set(auth(token));
    expect(open.statusCode).toBe(200);
    expect(open.body.success).toBe(true);
    const items = open.body.data.items;
    expect(items.map((item) => item.str).join('')).toMatch(/Student path/);
    expect(items[0].x).toBeGreaterThanOrEqual(0);
    expect(items[0].x).toBeLessThanOrEqual(1);
    expect(items[0].y).toBeGreaterThanOrEqual(0);
    expect(items[0].y).toBeLessThanOrEqual(1);
    expect(items[0].w).toBeGreaterThan(0);
    expect(items[0].h).toBeGreaterThan(0);

    const locked = await request(app)
      .get(`/api/reader/${paidBook._id}/page/2/text-layer`)
      .set(auth(token));
    expect(locked.statusCode).toBe(403);
    expect(JSON.stringify(locked.body)).not.toMatch(/Student path/);
  });
});
