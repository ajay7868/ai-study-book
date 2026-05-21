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

jest.setTimeout(30000);

let token;
let user;
let book;

beforeAll(async () => {
  await connectDB();
});

beforeEach(async () => {
  await clearDB();
  const seededUser = await seedUser('+919555555555');
  user = seededUser.user;
  token = seededUser.token;

  const category = await seedCategory('Quiz Test');
  book = await Book.create({
    title: 'Quiz Book',
    author: 'Pathshala Team',
    description: 'Quiz points test',
    category: category._id,
    pdfFile: '/tmp/quiz-book.pdf',
    totalPages: 100,
    previewPages: 5,
    isFree: true,
    price: 0,
    isPublished: true,
  });
});

afterAll(async () => {
  await disconnectDB();
});

describe('AI Quiz scoring and loyalty points', () => {
  it('awards points only for correct answers once', async () => {
    const session = await AIQuizSession.create({
      user: user._id,
      book: book._id,
      pageNumber: 10,
      questions: [
        { question: 'Q1', options: ['A', 'B', 'C', 'D'], correctAnswer: 1, explanation: 'B' },
        { question: 'Q2', options: ['A', 'B', 'C', 'D'], correctAnswer: 2, explanation: 'C' },
        { question: 'Q3', options: ['A', 'B', 'C', 'D'], correctAnswer: 3, explanation: 'D' },
      ],
    });

    const first = await request(app)
      .post('/api/ai/quiz/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({
        quizSessionId: session._id.toString(),
        answers: { 0: 1, 1: 0, 2: 3 }, // 2/3 correct
      });

    expect(first.statusCode).toBe(200);
    expect(first.body.data.correctCount).toBe(2);
    expect(first.body.data.totalQuestions).toBe(3);
    expect(first.body.data.pointsAwarded).toBeGreaterThan(0);
    expect(first.body.data.alreadySubmitted).toBe(false);

    const second = await request(app)
      .post('/api/ai/quiz/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({
        quizSessionId: session._id.toString(),
        answers: { 0: 1, 1: 2, 2: 3 },
      });

    expect(second.statusCode).toBe(200);
    expect(second.body.data.alreadySubmitted).toBe(true);
    expect(second.body.data.pointsAwarded).toBe(first.body.data.pointsAwarded);
  });
});
