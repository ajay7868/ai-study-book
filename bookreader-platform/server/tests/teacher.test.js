const request = require('supertest');
const app = require('../src/app');
const {
  connectDB, disconnectDB,
  seedUniversity, seedTeacher, seedCategory,
  seedStream, seedSemester, seedCourse,
} = require('./setup');

jest.setTimeout(30000);

let uniToken, uniVendor, teacherToken, teacherDoc, category;

beforeAll(async () => {
  await connectDB();
  const uni = await seedUniversity();
  uniToken = uni.token;
  uniVendor = uni.vendor;
  const t = await seedTeacher(uniVendor._id);
  teacherToken = t.token;
  teacherDoc = t.teacher;
  category = await seedCategory('Computer Science');
});

afterAll(async () => {
  await disconnectDB();
});

// ============ Teacher Auth ============
describe('Teacher Authentication', () => {
  it('should login with valid credentials', async () => {
    const res = await request(app)
      .post('/api/teacher/login')
      .send({ email: 'teacher@test.com', password: 'teacher12345678' });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.teacher.email).toBe('teacher@test.com');
    expect(res.body.data.university).toBeDefined();
  });

  it('should reject invalid password', async () => {
    const res = await request(app)
      .post('/api/teacher/login')
      .send({ email: 'teacher@test.com', password: 'wrongpassword' });
    expect(res.statusCode).toBe(401);
  });

  it('should reject non-existent email', async () => {
    const res = await request(app)
      .post('/api/teacher/login')
      .send({ email: 'nobody@test.com', password: 'anything' });
    expect(res.statusCode).toBe(401);
  });

  it('should allow password change', async () => {
    const res = await request(app)
      .post('/api/teacher/set-password')
      .send({
        email: 'teacher@test.com',
        currentPassword: 'teacher12345678',
        newPassword: 'newpass12345678',
      });
    expect(res.statusCode).toBe(200);

    // Verify new password works
    const loginRes = await request(app)
      .post('/api/teacher/login')
      .send({ email: 'teacher@test.com', password: 'newpass12345678' });
    expect(loginRes.statusCode).toBe(200);

    // Reset password for other tests
    await request(app)
      .post('/api/teacher/set-password')
      .send({
        email: 'teacher@test.com',
        currentPassword: 'newpass12345678',
        newPassword: 'teacher12345678',
      });
  });
});

// ============ Teacher Profile ============
describe('Teacher Profile', () => {
  it('should get teacher profile', async () => {
    const res = await request(app)
      .get('/api/teacher/me')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.teacher.email).toBe('teacher@test.com');
    expect(res.body.data.teacher.university).toBeDefined();
  });

  it('should update teacher profile', async () => {
    const res = await request(app)
      .put('/api/teacher/me')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ name: 'Dr. Updated', designation: 'Senior Professor' });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.teacher.name).toBe('Dr. Updated');
    expect(res.body.data.teacher.designation).toBe('Senior Professor');
  });

  it('should reject unauthenticated profile access', async () => {
    const res = await request(app).get('/api/teacher/me');
    expect(res.statusCode).toBe(401);
  });
});

// ============ Teacher Curriculum (Read-Only) ============
describe('Teacher Curriculum Access', () => {
  let streamId, semesterId;

  beforeAll(async () => {
    const stream = await seedStream(uniVendor._id, 'B.Tech ECE');
    streamId = stream._id;
    const sem = await seedSemester(streamId, uniVendor._id, 2);
    semesterId = sem._id;
    await seedCourse(semesterId, streamId, uniVendor._id);
  });

  it('should list university streams', async () => {
    const res = await request(app)
      .get('/api/teacher/streams')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.streams.length).toBeGreaterThanOrEqual(1);
  });

  it('should list semesters for a stream', async () => {
    const res = await request(app)
      .get(`/api/teacher/streams/${streamId}/semesters`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.semesters.length).toBeGreaterThanOrEqual(1);
  });

  it('should list courses for a semester', async () => {
    const res = await request(app)
      .get(`/api/teacher/semesters/${semesterId}/courses`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.courses.length).toBeGreaterThanOrEqual(1);
  });
});

// ============ Teacher Analytics ============
describe('Teacher Analytics', () => {
  it('should return overview analytics', async () => {
    const res = await request(app)
      .get('/api/teacher/analytics/overview')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.stats.totalBooks).toBeDefined();
    expect(res.body.data.stats.totalReads).toBeDefined();
  });

  it('should return reads analytics', async () => {
    const res = await request(app)
      .get('/api/teacher/analytics/reads')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.reads).toBeDefined();
  });
});
