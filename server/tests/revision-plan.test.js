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
const ReadingProgress = require('../src/models/ReadingProgress');
const RevisionItem = require('../src/models/RevisionItem');
const AIQuizSession = require('../src/models/AIQuizSession');
const { MASTERY_WEIGHTS, scoreMastery, assessConcept, topicsFromPages } = require('../src/services/mastery');

jest.setTimeout(30000);

const DAY = 24 * 60 * 60 * 1000;
const now = new Date('2026-06-10T00:00:00.000Z');
const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('mastery score and states', () => {
  it('applies the named weights and rounds M to an integer', () => {
    expect(MASTERY_WEIGHTS).toEqual({ Q: 0.3, R: 0.25, C: 0.2, U: 0.15, P: 0.1 });
    // 0.30*100 + 0.25*40 + 0.20*70 + 0.15*50 + 0.10*60 = 67.5
    expect(scoreMastery({ Q: 100, R: 40, C: 70, U: 50, P: 60 })).toBe(68);
    // 0.30*100 + 0.25*100 + 0.20*70 + 0.15*100 + 0.10*100 = 94
    expect(scoreMastery({ Q: 100, R: 100, C: 70, U: 100, P: 100 })).toBe(94);
  });

  it('marks an unresolved doubt as needs_attention', () => {
    const result = assessConcept({
      openDoubt: true,
      passes: [],
      failures: [],
      revision: 'none',
    }, now);

    expect(result.state).toBe('needs_attention');
    expect(result.reason).toBe('Unresolved doubt on this page');
  });

  it('marks two failures as needs_attention even after a later pass', () => {
    const result = assessConcept({
      openDoubt: false,
      passes: [new Date(now.getTime() - 2 * DAY)],
      failures: [
        new Date(now.getTime() - 5 * DAY),
        new Date(now.getTime() - 4 * DAY),
      ],
      revision: 'none',
    }, now);

    expect(result.state).toBe('needs_attention');
    expect(result.reason).toBe('Missed twice on this page');
  });

  it('sets R to 100 and can be strong after a pass at least 3 days later', () => {
    const result = assessConcept({
      openDoubt: false,
      passes: [
        new Date(now.getTime() - 10 * DAY),
        new Date(now.getTime() - 4 * DAY),
      ],
      failures: [],
      revision: 'none',
    }, now);

    expect(result.components).toMatchObject({ Q: 100, R: 100, C: 70, U: 100, P: 100 });
    expect(result.mastery).toBe(94);
    expect(result.state).toBe('strong');
  });

  it('leaves a read-only page off the plan and counts it as exposure', () => {
    expect(assessConcept({
      openDoubt: false,
      passes: [],
      failures: [],
      revision: 'none',
    }, now)).toBeNull();

    const plan = topicsFromPages([
      {
        bookId: 'book-1',
        title: 'Physics',
        slug: 'physics',
        pageNumber: 2,
        visited: true,
        canRead: true,
      },
    ], now);

    expect(plan.topics).toEqual([]);
    expect(plan.exposureCount).toBe(1);
  });

  it('rolls pages up to a chapter, ranks states, and caps the list at 12', () => {
    const chapters = [
      { title: 'Motion', startPage: 1 },
      { title: 'Energy', startPage: 10 },
    ];
    const base = { bookId: 'b1', title: 'Physics', slug: 'physics', chapters, canRead: true };
    const rolled = topicsFromPages([
      { ...base, pageNumber: 4, failures: [new Date(now.getTime() - 5 * DAY)] },
      { ...base, pageNumber: 6, failures: [new Date(now.getTime() - 4 * DAY)] },
      { ...base, pageNumber: 12, visited: true },
    ], now);

    expect(rolled.topics).toHaveLength(1);
    expect(rolled.topics[0]).toMatchObject({
      bookId: 'b1',
      title: 'Physics — Motion',
      pageNumber: 6,
      state: 'needs_attention',
      reason: 'Missed twice on this page',
      readHref: '/read/physics?page=6',
    });
    expect(rolled.exposureCount).toBe(1);

    const page = (pageNumber, signals) => ({
      bookId: 'b2',
      title: 'Chemistry',
      slug: 'chemistry',
      pageNumber,
      canRead: pageNumber !== 4,
      ...signals,
    });
    const ranked = topicsFromPages([
      page(1, { openDoubt: true, revision: 'open' }),
      page(2, { passes: [new Date(now.getTime() - 8 * DAY)] }),
      page(3, { passes: [new Date(now.getTime() - DAY)] }),
      page(4, {
        passes: [new Date(now.getTime() - 10 * DAY), new Date(now.getTime() - 4 * DAY)],
      }),
      ...Array.from({ length: 8 }, (_, index) => page(20 + index, { openDoubt: true, revision: 'open' })),
      page(5, {
        passes: [new Date(now.getTime() - 10 * DAY), new Date(now.getTime() - 4 * DAY)],
      }),
    ], now);

    expect(ranked.topics.map((topic) => topic.state).slice(0, 4)).toEqual([
      'needs_attention',
      'needs_attention',
      'needs_attention',
      'needs_attention',
    ]);
    expect(ranked.topics.some((topic) => topic.state === 'needs_revision')).toBe(true);
    expect(ranked.topics.some((topic) => topic.state === 'developing')).toBe(true);
    expect(ranked.topics.some((topic) => topic.state === 'strong')).toBe(true);
    expect(ranked.topics).toHaveLength(12);
    expect(ranked.topics.map((topic) => topic.state).indexOf('needs_revision'))
      .toBeLessThan(ranked.topics.map((topic) => topic.state).indexOf('developing'));
    expect(ranked.topics.map((topic) => topic.state).indexOf('developing'))
      .toBeLessThan(ranked.topics.map((topic) => topic.state).indexOf('strong'));
    expect(ranked.topics.find((topic) => topic.pageNumber === 4).readHref).toBe('/books/chemistry');
    expect(ranked.topics.find((topic) => topic.pageNumber === 2).reason).toBe('Due for a recall check');
  });
});

describe('GET /api/revision/plan', () => {
  let token;
  let user;
  let book;

  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDB();
    const seeded = await seedUser('+919111111111');
    user = seeded.user;
    token = seeded.token;
    const category = await seedCategory('Revision plan');
    book = await Book.create({
      title: 'Revision Physics',
      author: 'Pathshala Team',
      description: 'Plan test book',
      category: category._id,
      pdfFile: '/tmp/revision-plan-missing.pdf',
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

  it('returns the plan shape, hides read-only pages, and omits phone numbers', async () => {
    const denied = await request(app).get('/api/revision/plan');
    expect(denied.statusCode).toBe(401);

    await ReadingProgress.create({
      user: user._id,
      book: book._id,
      lastPageRead: 2,
      pagesVisited: [2],
    });
    await RevisionItem.create({
      user: user._id,
      book: book._id,
      pageNumber: 5,
      reason: 'doubt',
      text: 'SECRET_PAGE_SNIPPET why is this zero?',
    });

    const res = await request(app).get('/api/revision/plan').set(auth(token));

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.message).toBe('string');
    expect(res.body.data.exposureCount).toBe(1);
    expect(res.body.data.topics).toHaveLength(1);
    expect(res.body.data.topics[0]).toEqual({
      bookId: book._id.toString(),
      title: 'Revision Physics',
      pageNumber: 5,
      state: 'needs_attention',
      mastery: expect.any(Number),
      reason: 'Unresolved doubt on this page',
      readHref: `/read/${book.slug}?page=5`,
    });
    expect(JSON.stringify(res.body)).not.toContain('+919111111111');
    expect(JSON.stringify(res.body)).not.toContain('SECRET_PAGE_SNIPPET');
  });

  it('sends a locked page to the book page without its text', async () => {
    const category = await seedCategory('Paid plan');
    const paid = await Book.create({
      title: 'Paid Chemistry',
      author: 'Pathshala Team',
      description: 'Locked plan book',
      category: category._id,
      pdfFile: '/tmp/paid-plan-missing.pdf',
      totalPages: 30,
      previewPages: 1,
      isFree: false,
      price: 199,
      isPublished: true,
    });
    await RevisionItem.create({
      user: user._id,
      book: paid._id,
      pageNumber: 8,
      reason: 'quiz',
      text: 'LOCKED_SNIPPET what is the molar mass?',
    });

    const res = await request(app).get('/api/revision/plan').set(auth(token));

    expect(res.statusCode).toBe(200);
    expect(res.body.data.topics[0]).toMatchObject({
      bookId: paid._id.toString(),
      pageNumber: 8,
      state: 'needs_attention',
      readHref: `/books/${paid.slug}`,
    });
    expect(JSON.stringify(res.body)).not.toContain('LOCKED_SNIPPET');
  });

  it('records a pass when a quiz answer is correct and skips an all-wrong quiz', async () => {
    const QuizPass = require('../src/models/QuizPass');
    const wrong = await AIQuizSession.create({
      user: user._id,
      book: book._id,
      pageNumber: 3,
      questions: [
        { question: 'Missed?', options: ['A', 'B'], correctAnswer: 0 },
      ],
    });
    const partial = await AIQuizSession.create({
      user: user._id,
      book: book._id,
      pageNumber: 4,
      questions: [
        { question: 'One right?', options: ['A', 'B'], correctAnswer: 0 },
        { question: 'One wrong?', options: ['A', 'B'], correctAnswer: 1 },
      ],
    });

    await request(app)
      .post('/api/ai/quiz/submit')
      .set(auth(token))
      .send({ quizSessionId: wrong._id.toString(), answers: { 0: 1 } });
    await request(app)
      .post('/api/ai/quiz/submit')
      .set(auth(token))
      .send({ quizSessionId: partial._id.toString(), answers: { 0: 0, 1: 0 } });

    const passes = await QuizPass.find({ user: user._id }).sort({ pageNumber: 1 });
    expect(passes.map((pass) => pass.pageNumber)).toEqual([4]);
    expect(passes[0].book.toString()).toBe(book._id.toString());
    expect(passes[0].at).toBeInstanceOf(Date);
  });
});
