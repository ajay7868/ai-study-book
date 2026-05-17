const request = require('supertest');
const app = require('../src/app');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedUser,
  seedCategory,
  seedUniversity,
  seedInviteCode,
  seedPrivateBook,
} = require('./setup');

const Book = require('../src/models/Book');
const Bookmark = require('../src/models/Bookmark');
const Highlight = require('../src/models/Highlight');
const Note = require('../src/models/Note');
const ReadingProgress = require('../src/models/ReadingProgress');

jest.setTimeout(30000);

let token;
let user;
let category;
let book;

beforeAll(async () => {
  await connectDB();
});

beforeEach(async () => {
  await clearDB();

  const seededUser = await seedUser('+919777777777');
  user = seededUser.user;
  token = seededUser.token;

  category = await seedCategory('Exam Prep');
  book = await Book.create({
    title: 'Exam Ready Physics',
    author: 'Pathshala Team',
    description: 'A student test book',
    category: category._id,
    pdfFile: '/tmp/exam-ready-physics.pdf',
    totalPages: 100,
    previewPages: 5,
    isFree: true,
    price: 0,
    isPublished: true,
    coverImage: 'covers/physics.jpg',
  });
});

const createBook = (overrides = {}) => Book.create({
  title: overrides.title || 'Exam Ready Physics',
  author: overrides.author || 'Pathshala Team',
  description: 'A student test book',
  category: category._id,
  pdfFile: overrides.pdfFile || `/tmp/${overrides.title || 'exam-ready-physics'}.pdf`,
  totalPages: overrides.totalPages || 100,
  previewPages: 5,
  isFree: true,
  price: 0,
  isPublished: overrides.isPublished !== undefined ? overrides.isPublished : true,
  coverImage: 'covers/physics.jpg',
});

afterAll(async () => {
  await disconnectDB();
});

describe('Student Dashboard API', () => {
  it('GET /api/dashboard/student rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/dashboard/student');

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/dashboard/student returns an empty dashboard for a new student', async () => {
    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.summary.booksInProgress).toBe(0);
    expect(res.body.data.summary.completedBooks).toBe(0);
    expect(res.body.data.summary.savedArtifacts).toBe(0);
    expect(res.body.data.continueReading).toEqual([]);
    expect(res.body.data.nextAction.type).toBe('browse');
    expect(res.body.data.nextAction.href).toBe('/books');
  });

  it('GET /api/dashboard/student summarizes progress and study artifacts', async () => {
    await ReadingProgress.create({
      user: user._id,
      book: book._id,
      lastPageRead: 25,
      totalPagesRead: 25,
      isCompleted: false,
      lastReadAt: new Date('2026-05-17T08:00:00.000Z'),
    });

    await Bookmark.create({
      user: user._id,
      book: book._id,
      pageNumber: 25,
      label: 'Important derivation',
    });

    await Note.create({
      user: user._id,
      book: book._id,
      pageNumber: 25,
      content: 'Revise this before the exam.',
    });

    await Highlight.create({
      user: user._id,
      book: book._id,
      pageNumber: 24,
      region: { x: 10, y: 10, width: 100, height: 30 },
      color: 'yellow',
    });

    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.booksInProgress).toBe(1);
    expect(res.body.data.summary.completedBooks).toBe(0);
    expect(res.body.data.summary.pagesRead).toBe(25);
    expect(res.body.data.summary.savedArtifacts).toBe(3);
    expect(res.body.data.continueReading).toHaveLength(1);
    expect(res.body.data.continueReading[0]).toMatchObject({
      title: 'Exam Ready Physics',
      author: 'Pathshala Team',
      lastPageRead: 25,
      totalPages: 100,
      progress: 25,
      readHref: `/read/${book.slug}`,
    });
    expect(res.body.data.nextAction.type).toBe('continue-reading');
    expect(res.body.data.nextAction.href).toBe(`/read/${book.slug}`);
  });

  it('GET /api/dashboard/student summarizes all active books while limiting continue reading cards', async () => {
    const books = [
      book,
      await createBook({ title: 'Chemistry Practice' }),
      await createBook({ title: 'Maths Practice' }),
      await createBook({ title: 'Biology Practice' }),
      await createBook({ title: 'History Practice' }),
    ];

    await Promise.all(books.map((activeBook, index) => ReadingProgress.create({
      user: user._id,
      book: activeBook._id,
      lastPageRead: 10 * (index + 1),
      totalPagesRead: 10 * (index + 1),
      isCompleted: false,
      lastReadAt: new Date(`2026-05-17T0${index + 1}:00:00.000Z`),
    })));

    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.booksInProgress).toBe(5);
    expect(res.body.data.summary.pagesRead).toBe(150);
    expect(res.body.data.continueReading).toHaveLength(4);
  });

  it('GET /api/dashboard/student skips unavailable recent progress before choosing continue reading cards', async () => {
    const recentUnavailableBooks = await Promise.all([
      createBook({ title: 'Unpublished Physics 1', isPublished: false }),
      createBook({ title: 'Unpublished Physics 2', isPublished: false }),
      createBook({ title: 'Deleted Physics 1' }),
      createBook({ title: 'Deleted Physics 2' }),
    ]);
    await Book.deleteMany({ _id: { $in: recentUnavailableBooks.slice(2).map((item) => item._id) } });

    await Promise.all(recentUnavailableBooks.map((unavailableBook, index) => ReadingProgress.create({
      user: user._id,
      book: unavailableBook._id,
      lastPageRead: 5,
      totalPagesRead: 5,
      isCompleted: false,
      lastReadAt: new Date(`2026-05-17T1${index}:00:00.000Z`),
    })));

    await ReadingProgress.create({
      user: user._id,
      book: book._id,
      lastPageRead: 33,
      totalPagesRead: 33,
      isCompleted: false,
      lastReadAt: new Date('2026-05-16T08:00:00.000Z'),
    });

    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.booksInProgress).toBe(1);
    expect(res.body.data.summary.pagesRead).toBe(33);
    expect(res.body.data.continueReading).toHaveLength(1);
    expect(res.body.data.continueReading[0].title).toBe('Exam Ready Physics');
    expect(res.body.data.nextAction.type).toBe('continue-reading');
    expect(res.body.data.nextAction.href).toBe(`/read/${book.slug}`);
  });

  it('GET /api/dashboard/student excludes private university progress after membership is removed', async () => {
    const { vendor: university } = await seedUniversity();
    const invite = await seedInviteCode(university._id);
    const privateBook = await seedPrivateBook(university._id, category._id);

    const joinRes = await request(app)
      .post('/api/university-access/join')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: invite.code });

    expect(joinRes.statusCode).toBe(200);

    await ReadingProgress.create({
      user: user._id,
      book: privateBook._id,
      lastPageRead: 7,
      totalPagesRead: 7,
      isCompleted: false,
      lastReadAt: new Date('2026-05-17T09:00:00.000Z'),
    });

    const leaveRes = await request(app)
      .delete(`/api/university-access/${university._id}/leave`)
      .set('Authorization', `Bearer ${token}`);

    expect(leaveRes.statusCode).toBe(200);

    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.booksInProgress).toBe(0);
    expect(res.body.data.summary.pagesRead).toBe(0);
    expect(res.body.data.continueReading).toEqual([]);
    expect(res.body.data.nextAction.type).toBe('browse');
    expect(res.body.data.nextAction.href).toBe('/books');
  });

  it('GET /api/dashboard/student excludes private completed books and artifacts after membership is removed', async () => {
    const { vendor: university } = await seedUniversity();
    const invite = await seedInviteCode(university._id);
    const privateBook = await seedPrivateBook(university._id, category._id);

    const joinRes = await request(app)
      .post('/api/university-access/join')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: invite.code });

    expect(joinRes.statusCode).toBe(200);

    await ReadingProgress.create({
      user: user._id,
      book: privateBook._id,
      lastPageRead: 10,
      totalPagesRead: 10,
      isCompleted: true,
      lastReadAt: new Date('2026-05-17T09:00:00.000Z'),
    });

    await Bookmark.create({
      user: user._id,
      book: privateBook._id,
      pageNumber: 4,
      label: 'Private bookmark',
    });

    await Note.create({
      user: user._id,
      book: privateBook._id,
      pageNumber: 5,
      content: 'Private note',
    });

    await Highlight.create({
      user: user._id,
      book: privateBook._id,
      pageNumber: 6,
      region: { x: 12, y: 12, width: 120, height: 40 },
      color: 'yellow',
    });

    const leaveRes = await request(app)
      .delete(`/api/university-access/${university._id}/leave`)
      .set('Authorization', `Bearer ${token}`);

    expect(leaveRes.statusCode).toBe(200);

    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.completedBooks).toBe(0);
    expect(res.body.data.summary.savedArtifacts).toBe(0);
  });
});
