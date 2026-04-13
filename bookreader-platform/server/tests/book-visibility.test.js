const request = require('supertest');
const app = require('../src/app');
const {
  connectDB, disconnectDB,
  seedUser, seedAdmin, seedUniversity, seedCategory,
  seedInviteCode, seedPrivateBook,
} = require('./setup');
const Book = require('../src/models/Book');

jest.setTimeout(30000);

let enrolledToken, unenrolledToken, adminToken;
let uniVendor, category, privateBook, publicBook;

beforeAll(async () => {
  await connectDB();

  const admin = await seedAdmin();
  adminToken = admin.token;

  const uni = await seedUniversity();
  uniVendor = uni.vendor;
  category = await seedCategory('Math');

  // Create private and public books
  privateBook = await seedPrivateBook(uniVendor._id, category._id);
  publicBook = await Book.create({
    title: 'Public Book',
    author: 'Public Author',
    category: category._id,
    pdfFile: '/tmp/public.pdf',
    totalPages: 5,
    isFree: true,
    isPublished: true,
    visibility: 'public_free',
    approvalStatus: 'approved',
  });

  // Enroll one student
  const invite = await seedInviteCode(uniVendor._id);
  const enrolled = await seedUser('+919555555555');
  enrolledToken = enrolled.token;
  await request(app)
    .post('/api/university-access/join')
    .set('Authorization', `Bearer ${enrolledToken}`)
    .send({ code: invite.code });

  // Create non-enrolled student
  const unenrolled = await seedUser('+919666666666');
  unenrolledToken = unenrolled.token;
});

afterAll(async () => {
  await disconnectDB();
});

describe('Book Visibility in Public Listings', () => {
  it('should show public books in listing', async () => {
    const res = await request(app).get('/api/books');
    expect(res.statusCode).toBe(200);
    const titles = res.body.data.books.map((b) => b.title);
    expect(titles).toContain('Public Book');
  });

  it('should NOT show private books in public listing', async () => {
    const res = await request(app).get('/api/books');
    expect(res.statusCode).toBe(200);
    const titles = res.body.data.books.map((b) => b.title);
    expect(titles).not.toContain('Private University Book');
  });
});

describe('Book Detail Access Control', () => {
  it('should block unauthenticated access to private book', async () => {
    const res = await request(app).get(`/api/books/${privateBook._id}`);
    expect(res.statusCode).toBe(403);
  });

  it('should block unenrolled student from private book detail', async () => {
    const res = await request(app)
      .get(`/api/books/${privateBook._id}`)
      .set('Authorization', `Bearer ${unenrolledToken}`);
    expect(res.statusCode).toBe(403);
    expect(res.body.message).toContain('enrolled');
  });

  it('should allow enrolled student to view private book detail', async () => {
    const res = await request(app)
      .get(`/api/books/${privateBook._id}`)
      .set('Authorization', `Bearer ${enrolledToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.book.title).toBe('Private University Book');
  });

  it('should allow anyone to view public book', async () => {
    const res = await request(app).get(`/api/books/${publicBook._id}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.book.title).toBe('Public Book');
  });
});

describe('Migration Compatibility', () => {
  it('should handle books without visibility field gracefully', async () => {
    // Legacy book (no visibility field)
    const legacyBook = await Book.create({
      title: 'Legacy Book',
      author: 'Old Author',
      category: category._id,
      pdfFile: '/tmp/legacy.pdf',
      totalPages: 3,
      isFree: true,
      isPublished: true,
      approvalStatus: 'approved',
    });
    // Remove visibility field to simulate legacy
    await Book.updateOne({ _id: legacyBook._id }, { $unset: { visibility: 1 } });

    // Should still appear in public listing
    const res = await request(app).get('/api/books');
    expect(res.statusCode).toBe(200);
    const titles = res.body.data.books.map((b) => b.title);
    expect(titles).toContain('Legacy Book');
  });
});
