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
const AIQuizSession = require('../src/models/AIQuizSession');
const UserPreferences = require('../src/models/UserPreferences');

jest.setTimeout(30000);

let token;
let user;
let book;
let otherToken;

const auth = (t) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  await connectDB();
});

beforeEach(async () => {
  await clearDB();
  const seeded = await seedUser('+919111111111');
  user = seeded.user;
  token = seeded.token;
  otherToken = (await seedUser('+919222222222')).token;

  const category = await seedCategory('Revision');
  book = await Book.create({
    title: 'Revision Physics',
    author: 'Pathshala Team',
    description: 'Queue test book',
    category: category._id,
    pdfFile: '/tmp/revision-physics-missing.pdf',
    totalPages: 40,
    previewPages: 5,
    isFree: true,
    price: 0,
    isPublished: true,
  });
});

afterAll(async () => {
  await disconnectDB();
});

describe('Revision queue', () => {
  it('rejects an unauthenticated queue request', async () => {
    const res = await request(app).get('/api/revision');
    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('stores a missed quiz question and leaves correct quizzes off the queue', async () => {
    const missed = await AIQuizSession.create({
      user: user._id,
      book: book._id,
      pageNumber: 8,
      questions: [
        { question: 'What is inertia?', options: ['Mass', 'Force'], correctAnswer: 0 },
      ],
    });

    const wrong = await request(app)
      .post('/api/ai/quiz/submit')
      .set(auth(token))
      .send({ quizSessionId: missed._id.toString(), answers: { 0: 1 } });

    expect(wrong.statusCode).toBe(200);

    const listed = await request(app).get('/api/revision').set(auth(token));
    expect(listed.statusCode).toBe(200);
    expect(listed.body.success).toBe(true);
    expect(listed.body.data.items).toHaveLength(1);
    expect(listed.body.data.items[0]).toMatchObject({
      pageNumber: 8,
      reason: 'quiz',
      text: 'What is inertia?',
      readHref: `/read/${book.slug}?page=8`,
    });
    expect(JSON.stringify(listed.body)).not.toContain('+919111111111');

    const perfect = await AIQuizSession.create({
      user: user._id,
      book: book._id,
      pageNumber: 9,
      questions: [
        { question: 'Unit of force?', options: ['Newton', 'Joule'], correctAnswer: 0 },
      ],
    });
    await request(app)
      .post('/api/ai/quiz/submit')
      .set(auth(token))
      .send({ quizSessionId: perfect._id.toString(), answers: { 0: 0 } });

    const after = await request(app).get('/api/revision').set(auth(token));
    expect(after.body.data.items.map((item) => item.pageNumber)).toEqual([8]);
  });

  it('queues a saved doubt on that page', async () => {
    const res = await request(app)
      .post(`/api/doubts/${book._id}`)
      .set(auth(token))
      .send({ pageNumber: 4, question: 'Why is torque zero here?' });

    expect(res.statusCode).toBe(201);

    const listed = await request(app).get('/api/revision').set(auth(token));
    expect(listed.body.data.items).toHaveLength(1);
    expect(listed.body.data.items[0]).toMatchObject({
      pageNumber: 4,
      reason: 'doubt',
      text: 'Why is torque zero here?',
    });
  });

  it('queues a page the student left and clears it when they open that page again', async () => {
    const first = await request(app)
      .put(`/api/progress/${book._id}`)
      .set(auth(token))
      .send({ pageNumber: 3 });
    expect(first.statusCode).toBe(200);

    const stay = await request(app)
      .put(`/api/progress/${book._id}`)
      .set(auth(token))
      .send({ pageNumber: 3 });
    expect(stay.statusCode).toBe(200);

    const stillEmpty = await request(app).get('/api/revision').set(auth(token));
    expect(stillEmpty.body.data.items).toEqual([]);

    const left = await request(app)
      .put(`/api/progress/${book._id}`)
      .set(auth(token))
      .send({ pageNumber: 4 });
    expect(left.statusCode).toBe(200);

    const queued = await request(app).get('/api/revision').set(auth(token));
    expect(queued.body.data.items).toHaveLength(1);
    expect(queued.body.data.items[0]).toMatchObject({
      pageNumber: 3,
      reason: 'unfinished',
      text: 'Left unfinished',
    });
    expect(queued.body.data.items[0].clearedAt == null).toBe(true);

    const reread = await request(app)
      .put(`/api/progress/${book._id}`)
      .set(auth(token))
      .send({ pageNumber: 3 });
    expect(reread.statusCode).toBe(200);

    const cleared = await request(app).get('/api/revision').set(auth(token));
    const openPages = cleared.body.data.items.map((item) => item.pageNumber);
    expect(openPages).not.toContain(3);

    const RevisionItem = require('../src/models/RevisionItem');
    const history = await RevisionItem.find({ user: user._id, pageNumber: 3 });
    expect(history).toHaveLength(1);
    expect(history[0].clearedAt).toBeTruthy();
  });

  it('caps the open list at 5 and clears one item without deleting it', async () => {
    for (let page = 1; page <= 7; page += 1) {
      const res = await request(app)
        .put(`/api/progress/${book._id}`)
        .set(auth(token))
        .send({ pageNumber: page });
      expect(res.statusCode).toBe(200);
    }

    const listed = await request(app).get('/api/revision').set(auth(token));
    expect(listed.body.data.items).toHaveLength(5);
    expect(listed.body.data.items.map((item) => item.pageNumber)).toEqual([6, 5, 4, 3, 2]);

    const RevisionItem = require('../src/models/RevisionItem');
    const indexes = await RevisionItem.collection.indexes();
    expect(indexes.some((idx) => idx.key.user === 1 && idx.key.clearedAt === 1)).toBe(true);

    const target = listed.body.data.items[0];
    const cleared = await request(app)
      .post(`/api/revision/${target.id}/clear`)
      .set(auth(token));
    expect(cleared.statusCode).toBe(200);
    expect(cleared.body.success).toBe(true);
    expect(cleared.body.data.clearedAt).toBeTruthy();

    const again = await request(app).get('/api/revision').set(auth(token));
    expect(again.body.data.items.map((item) => item.id)).not.toContain(target.id);

    const denied = await request(app)
      .post(`/api/revision/${again.body.data.items[0].id}/clear`)
      .set(auth(otherToken));
    expect(denied.statusCode).toBe(404);

    const bad = await request(app)
      .post('/api/revision/not-an-id/clear')
      .set(auth(token));
    expect(bad.statusCode).toBe(400);
  });

  it('returns the open note for a reader page', async () => {
    await request(app)
      .post(`/api/doubts/${book._id}`)
      .set(auth(token))
      .send({ pageNumber: 4, question: 'Show this beside the page' });

    const res = await request(app)
      .get('/api/revision')
      .query({ bookId: book._id.toString(), pageNumber: 4 })
      .set(auth(token));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].text).toBe('Show this beside the page');
  });
});

describe('Exam date and saved page', () => {
  it('stores one exam date and a daily page target, and rejects bad targets', async () => {
    const bad = await request(app)
      .put('/api/preferences')
      .set(auth(token))
      .send({ dailyPageTarget: 0, examDate: '2026-12-01' });
    expect(bad.statusCode).toBe(400);

    const huge = await request(app)
      .put('/api/preferences')
      .set(auth(token))
      .send({ dailyPageTarget: 101 });
    expect(huge.statusCode).toBe(400);

    const saved = await request(app)
      .put('/api/preferences')
      .set(auth(token))
      .send({ examDate: '2026-12-01', dailyPageTarget: 12 });
    expect(saved.statusCode).toBe(200);
    expect(saved.body.data.dailyPageTarget).toBe(12);
    expect(JSON.stringify(saved.body)).not.toContain('+919111111111');

    const prefs = await UserPreferences.findOne({ user: user._id });
    expect(prefs.dailyPageTarget).toBe(12);
    expect(prefs.examDate).toBeTruthy();

    const dash = await request(app).get('/api/dashboard/student').set(auth(token));
    expect(dash.statusCode).toBe(200);
    expect(dash.body.data.studyPlan.dailyPageTarget).toBe(12);
    expect(dash.body.data.studyPlan.daysUntilExam).toEqual(expect.any(Number));
    expect(Array.isArray(dash.body.data.revisionQueue)).toBe(true);
    expect(dash.body.data.savedPage).toBeNull();
    expect(JSON.stringify(dash.body)).not.toContain('+919111111111');
  });

  it('saves one page for a weak connection and replaces the previous save', async () => {
    const category = await Book.findById(book._id).select('category');
    const other = await Book.create({
      title: 'Second Book',
      author: 'Pathshala Team',
      description: 'Replacement',
      category: category.category,
      pdfFile: '/tmp/second-missing.pdf',
      totalPages: 10,
      previewPages: 2,
      isFree: true,
      price: 0,
      isPublished: true,
    });

    const missing = await request(app)
      .post('/api/revision/saved-page')
      .set(auth(token))
      .send({ bookId: book._id.toString(), pageNumber: 0 });
    expect(missing.statusCode).toBe(400);

    const first = await request(app)
      .post('/api/revision/saved-page')
      .set(auth(token))
      .send({ bookId: book._id.toString(), pageNumber: 6 });
    expect(first.statusCode).toBe(200);
    expect(first.body.data.savedPage).toMatchObject({
      pageNumber: 6,
      pageEnd: 6,
      label: 'page',
      readHref: `/read/${book.slug}?page=6`,
    });

    const second = await request(app)
      .post('/api/revision/saved-page')
      .set(auth(token))
      .send({ bookId: other._id.toString(), pageNumber: 2 });
    expect(second.statusCode).toBe(200);
    expect(second.body.data.savedPage.pageNumber).toBe(2);
    expect(second.body.data.savedPage.bookId).toBe(other._id.toString());

    const dash = await request(app).get('/api/dashboard/student').set(auth(token));
    expect(dash.body.data.savedPage.pageNumber).toBe(2);
    expect(dash.body.data.savedPage.label).toBe('page');
    expect(dash.body.data.revisionQueue).toEqual([]);
  });
});
