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
const StudyGroup = require('../src/models/StudyGroup');
const ReadingProgress = require('../src/models/ReadingProgress');

jest.setTimeout(30000);

let token;
let secondUserToken;
let user;
let book;
let group;

beforeAll(async () => {
  await connectDB();
});

beforeEach(async () => {
  await clearDB();
  const seededUser = await seedUser('+919666666666');
  user = seededUser.user;
  token = seededUser.token;
  const secondUser = await seedUser('+919666666667');
  secondUserToken = secondUser.token;

  const category = await seedCategory('Physics');
  book = await Book.create({
    title: 'Mechanics',
    author: 'Pathshala Team',
    description: 'Core mechanics',
    category: category._id,
    pdfFile: '/tmp/mechanics.pdf',
    totalPages: 200,
    previewPages: 5,
    isFree: true,
    price: 0,
    isPublished: true,
  });

  group = await StudyGroup.create({
    name: 'Exam squad',
    creator: user._id,
    members: [{ user: user._id, role: 'admin' }],
    currentlyReading: book._id,
    inviteCode: 'SQUAD123',
  });
});

afterAll(async () => {
  await disconnectDB();
});

describe('Loyalty and group challenge APIs', () => {
  it('awards loyalty points for notes and returns loyalty summary', async () => {
    const createNoteRes = await request(app)
      .post(`/api/notes/${book._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ pageNumber: 2, content: 'Important formula' });

    expect(createNoteRes.statusCode).toBe(201);

    const loyaltyRes = await request(app)
      .get('/api/loyalty/me')
      .set('Authorization', `Bearer ${token}`);

    expect(loyaltyRes.statusCode).toBe(200);
    expect(loyaltyRes.body.data.points).toBeGreaterThan(0);
    expect(loyaltyRes.body.data.recentEvents.length).toBeGreaterThan(0);
  });

  it('creates and scores a group challenge', async () => {
    await ReadingProgress.create({
      user: user._id,
      book: book._id,
      lastPageRead: 30,
      totalPagesRead: 30,
      isCompleted: false,
    });

    const createRes = await request(app)
      .post(`/api/challenges/groups/${group._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Week 1 sprint',
        target: 100,
        endDate: new Date(Date.now() + 86400000).toISOString(),
      });

    expect(createRes.statusCode).toBe(201);

    const challengeId = createRes.body.data.challenge._id;
    const scoreRes = await request(app)
      .get(`/api/challenges/groups/${group._id}/${challengeId}/scoreboard`)
      .set('Authorization', `Bearer ${token}`);

    expect(scoreRes.statusCode).toBe(200);
    expect(scoreRes.body.data.metric.current).toBe(30);
    expect(scoreRes.body.data.members[0].pagesRead).toBe(30);
  });

  it('joins group by id even with empty request body', async () => {
    const res = await request(app)
      .post(`/api/study-groups/${group._id}/join`)
      .set('Authorization', `Bearer ${secondUserToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Joined group');
  });

  it('joins group by invite code with lowercase/spaces', async () => {
    const res = await request(app)
      .post('/api/study-groups/join')
      .set('Authorization', `Bearer ${secondUserToken}`)
      .send({ inviteCode: `  ${group.inviteCode.toLowerCase()}  ` });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Joined group');
  });
});
