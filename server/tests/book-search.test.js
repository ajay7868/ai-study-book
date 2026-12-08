const request = require('supertest');
const app = require('../src/app');
const { connectDB, disconnectDB, seedCategory } = require('./setup');
const Book = require('../src/models/Book');

jest.setTimeout(30000);

beforeAll(async () => {
  await connectDB();
  const category = await seedCategory('Search');
  await Book.create({
    title: 'Test Book',
    author: 'Test Author',
    description: 'A xylophone primer',
    category: category._id,
    pdfFile: '/tmp/search-test.pdf',
    totalPages: 10,
    previewPages: 1,
    isFree: false,
    isPublished: true,
    visibility: 'public_paid',
    approvalStatus: 'approved',
  });
  await Book.create({
    title: 'Gardening Guide',
    author: 'Plant Person',
    description: 'Soil and seasons',
    category: category._id,
    pdfFile: '/tmp/search-other.pdf',
    totalPages: 4,
    previewPages: 1,
    isFree: true,
    isPublished: true,
    visibility: 'public_free',
    approvalStatus: 'approved',
  });
});

afterAll(async () => {
  await disconnectDB();
});

async function titlesFor(search) {
  const res = await request(app).get('/api/books').query({ search });
  expect(res.statusCode).toBe(200);
  return {
    total: res.body.data.pagination.total,
    titles: res.body.data.books.map((b) => b.title),
  };
}

describe('GET /api/books search', () => {
  it('returns no books when the query matches nothing', async () => {
    const { total, titles } = await titlesFor('zzzz-no-such-book-audit');
    expect(total).toBe(0);
    expect(titles).toEqual([]);
  });

  it('matches title, author, and description', async () => {
    expect((await titlesFor('Test Book')).titles).toEqual(['Test Book']);
    expect((await titlesFor('Test Author')).titles).toEqual(['Test Book']);
    expect((await titlesFor('xylophone')).titles).toEqual(['Test Book']);
  });
});
