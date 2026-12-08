const fs = require('fs');
const os = require('os');
const path = require('path');

// Must be set before anything reads UPLOAD_DIR at require time.
const UPLOAD_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'book-cleanup-'));
process.env.UPLOAD_DIR = UPLOAD_ROOT;
process.env.STORAGE_PROVIDER = 'local';

const request = require('supertest');
const app = require('../src/app');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedAdmin,
  seedUser,
  seedCategory,
  seedUniversity,
  seedVendor,
  seedTeacher,
} = require('./setup');
const Book = require('../src/models/Book');
const BookPageText = require('../src/models/BookPageText');
const Favorite = require('../src/models/Favorite');
const Order = require('../src/models/Order');

jest.setTimeout(30000);

const writeFile = (rel, contents = 'x') => {
  const full = path.join(UPLOAD_ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contents);
  return full;
};

const exists = (rel) => fs.existsSync(path.join(UPLOAD_ROOT, rel));

let category;

// Creates a book with every derived artifact the app produces for it.
const seedBookWithAssets = async (owner = {}, name = 'book') => {
  const pdfFile = writeFile(`books/${name}.pdf`, '%PDF-1.4');
  writeFile(`covers/${name}.jpg`);
  const book = await Book.create({
    title: `Cleanup ${name}`,
    author: 'Pathshala',
    category: category._id,
    pdfFile,
    coverImage: `covers/${name}.jpg`,
    totalPages: 2,
    isFree: true,
    isPublished: true,
    ...owner,
  });
  const id = String(book._id);
  writeFile(`renders/${id}/p1.webp`);
  writeFile(`assets/renders/${id}/p1.webp`);
  writeFile(`assets/books/${id}/v1/original.pdf`, '%PDF-1.4');
  await BookPageText.insertMany([1, 2].map((pageNumber) => ({ book: book._id, pageNumber, text: `page ${pageNumber}` })));
  return book;
};

const assetPaths = (book, name) => {
  const id = String(book._id);
  return [
    `books/${name}.pdf`,
    `covers/${name}.jpg`,
    `renders/${id}`,
    `assets/renders/${id}`,
    `assets/books/${id}`,
  ];
};

const expectAllGone = async (book, name) => {
  expect(await Book.exists({ _id: book._id })).toBeNull();
  expect(await BookPageText.countDocuments({ book: book._id })).toBe(0);
  expect(await Favorite.countDocuments({ book: book._id })).toBe(0);
  assetPaths(book, name).forEach((rel) => expect(exists(rel)).toBe(false));
};

beforeAll(async () => {
  await connectDB();
});

afterAll(async () => {
  await disconnectDB();
  fs.rmSync(UPLOAD_ROOT, { recursive: true, force: true });
});

beforeEach(async () => {
  await clearDB();
  category = await seedCategory('Cleanup');
});

describe('book deletion removes files, caches, and page text', () => {
  it('admin delete', async () => {
    const { token } = await seedAdmin();
    const { user } = await seedUser('+919777777777');
    const book = await seedBookWithAssets({}, 'admin');
    const keep = await seedBookWithAssets({}, 'keep');
    await Favorite.create({ user: user._id, book: book._id });
    await Order.create({ user: user._id, book: book._id, amount: 100, originalAmount: 100, razorpayOrderId: 'order_keep', status: 'paid' });

    const res = await request(app).delete(`/api/books/${book._id}`).set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    await expectAllGone(book, 'admin');
    expect(await Order.countDocuments({ book: book._id })).toBe(1);
    assetPaths(keep, 'keep').forEach((rel) => expect(exists(rel)).toBe(true));
    expect(await BookPageText.countDocuments({ book: keep._id })).toBe(2);
  });

  it('vendor delete', async () => {
    const { vendor, token } = await seedVendor();
    const book = await seedBookWithAssets({ vendor: vendor._id }, 'vendor');

    const res = await request(app).delete(`/api/vendor/books/${book._id}`).set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    await expectAllGone(book, 'vendor');
  });

  it('teacher delete', async () => {
    const { vendor: university } = await seedUniversity();
    const { teacher, token } = await seedTeacher(university._id);
    const book = await seedBookWithAssets({ university: university._id, teacher: teacher._id, visibility: 'private' }, 'teacher');

    const res = await request(app).delete(`/api/teacher/books/${book._id}`).set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    await expectAllGone(book, 'teacher');
  });

  it('university delete', async () => {
    const { vendor: university, token } = await seedUniversity();
    const book = await seedBookWithAssets({ vendor: university._id, university: university._id, visibility: 'private' }, 'uni');

    const res = await request(app).delete(`/api/university/books/${book._id}`).set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    await expectAllGone(book, 'uni');
  });

  it('another owner cannot delete the book or its files', async () => {
    const { vendor } = await seedVendor();
    const { token: otherToken } = await seedUniversity();
    const book = await seedBookWithAssets({ vendor: vendor._id }, 'notyours');

    const res = await request(app).delete(`/api/vendor/books/${book._id}`).set('Authorization', `Bearer ${otherToken}`);

    expect(res.statusCode).toBe(404);
    expect(await Book.exists({ _id: book._id })).toBeTruthy();
    assetPaths(book, 'notyours').forEach((rel) => expect(exists(rel)).toBe(true));
  });

  it('keeps a PDF another book still uses and never deletes outside UPLOAD_DIR', async () => {
    const { token } = await seedAdmin();
    const book = await seedBookWithAssets({}, 'shared');
    await Book.create({
      title: 'Same file',
      author: 'Pathshala',
      category: category._id,
      pdfFile: book.pdfFile,
      totalPages: 2,
    });
    const outside = path.join(os.tmpdir(), `outside-${Date.now()}.pdf`);
    fs.writeFileSync(outside, '%PDF-1.4');
    const external = await Book.create({
      title: 'External file',
      author: 'Pathshala',
      category: category._id,
      pdfFile: outside,
      coverImage: '../../escape.jpg',
      totalPages: 1,
    });

    await request(app).delete(`/api/books/${book._id}`).set('Authorization', `Bearer ${token}`).expect(200);
    await request(app).delete(`/api/books/${external._id}`).set('Authorization', `Bearer ${token}`).expect(200);

    expect(exists('books/shared.pdf')).toBe(true);
    expect(exists('covers/shared.jpg')).toBe(false);
    expect(fs.existsSync(outside)).toBe(true);
    fs.rmSync(outside, { force: true });
  });
});
