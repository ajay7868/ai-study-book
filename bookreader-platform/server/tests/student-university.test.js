const request = require('supertest');
const app = require('../src/app');
const {
  connectDB, disconnectDB,
  seedUser, seedUniversity, seedCategory,
  seedInviteCode, seedPrivateBook,
} = require('./setup');
const UniversityInviteCode = require('../src/models/UniversityInviteCode');

jest.setTimeout(30000);

let userToken, userId, uniVendor, category, inviteCode;

beforeAll(async () => {
  await connectDB();
  const user = await seedUser('+919111111111');
  userToken = user.token;
  userId = user.user._id;
  const uni = await seedUniversity();
  uniVendor = uni.vendor;
  category = await seedCategory('Physics');
  inviteCode = await seedInviteCode(uniVendor._id);
  await seedPrivateBook(uniVendor._id, category._id);
});

afterAll(async () => {
  await disconnectDB();
});

// ============ Join University ============
describe('Join University', () => {
  it('should reject empty invite code', async () => {
    const res = await request(app)
      .post('/api/university-access/join')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: '' });
    expect(res.statusCode).toBe(400);
  });

  it('should reject invalid invite code', async () => {
    const res = await request(app)
      .post('/api/university-access/join')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'INVALID_CODE' });
    expect(res.statusCode).toBe(404);
  });

  it('should join university with valid code', async () => {
    const res = await request(app)
      .post('/api/university-access/join')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'TESTCODE' });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.universityId).toBeDefined();

    // Verify invite code usage incremented
    const updated = await UniversityInviteCode.findById(inviteCode._id);
    expect(updated.usedCount).toBe(1);
  });

  it('should reject duplicate join', async () => {
    const res = await request(app)
      .post('/api/university-access/join')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'TESTCODE' });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toContain('already joined');
  });

  it('should reject expired invite code', async () => {
    const expired = await UniversityInviteCode.create({
      code: 'EXPIRED01',
      university: uniVendor._id,
      createdBy: uniVendor._id,
      expiresAt: new Date('2020-01-01'),
    });

    const { token } = await seedUser('+919222222222');
    const res = await request(app)
      .post('/api/university-access/join')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'EXPIRED01' });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toContain('expired');
  });

  it('should reject invite code that reached max uses', async () => {
    const limited = await UniversityInviteCode.create({
      code: 'LIMITED01',
      university: uniVendor._id,
      createdBy: uniVendor._id,
      maxUses: 1,
      usedCount: 1,
    });

    const { token } = await seedUser('+919333333333');
    const res = await request(app)
      .post('/api/university-access/join')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'LIMITED01' });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toContain('usage limit');
  });

  it('should reject unauthenticated join', async () => {
    const res = await request(app)
      .post('/api/university-access/join')
      .send({ code: 'TESTCODE' });
    expect(res.statusCode).toBe(401);
  });
});

// ============ My Universities ============
describe('My Universities', () => {
  it('should list joined universities', async () => {
    const res = await request(app)
      .get('/api/university-access/my-universities')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.universities).toHaveLength(1);
    expect(res.body.data.universities[0].name).toBe('Test University');
  });
});

// ============ Private Book Access ============
describe('Private Book Access', () => {
  it('should access private books as enrolled student', async () => {
    const res = await request(app)
      .get(`/api/university-access/${uniVendor._id}/books`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.books.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.books[0].visibility).toBe('private');
  });

  it('should reject non-enrolled student from private books', async () => {
    const { token } = await seedUser('+919444444444');
    const res = await request(app)
      .get(`/api/university-access/${uniVendor._id}/books`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(403);
    expect(res.body.message).toContain('not enrolled');
  });

  it('should NOT show private books in public book listing', async () => {
    const res = await request(app).get('/api/books');
    expect(res.statusCode).toBe(200);
    const privateBooks = res.body.data.books.filter((b) => b.visibility === 'private');
    expect(privateBooks).toHaveLength(0);
  });
});

// ============ Leave University ============
describe('Leave University', () => {
  it('should leave university', async () => {
    const res = await request(app)
      .delete(`/api/university-access/${uniVendor._id}/leave`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.statusCode).toBe(200);
  });

  it('should no longer list the university', async () => {
    const res = await request(app)
      .get('/api/university-access/my-universities')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.universities).toHaveLength(0);
  });

  it('should no longer access private books after leaving', async () => {
    const res = await request(app)
      .get(`/api/university-access/${uniVendor._id}/books`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.statusCode).toBe(403);
  });
});
