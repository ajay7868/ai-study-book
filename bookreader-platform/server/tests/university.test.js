const request = require('supertest');
const app = require('../src/app');
const {
  connectDB, disconnectDB, clearDB,
  seedAdmin, seedUniversity, seedVendor, seedCategory,
} = require('./setup');

jest.setTimeout(30000);

let uniToken, uniVendor, adminToken, vendorToken;

beforeAll(async () => {
  await connectDB();
  const admin = await seedAdmin();
  adminToken = admin.token;
  const uni = await seedUniversity();
  uniToken = uni.token;
  uniVendor = uni.vendor;
  const vendor = await seedVendor();
  vendorToken = vendor.token;
});

afterAll(async () => {
  await disconnectDB();
});

// ============ Access Control ============
describe('University Access Control', () => {
  it('should reject non-university vendor from university endpoints', async () => {
    const res = await request(app)
      .get('/api/university/streams')
      .set('Authorization', `Bearer ${vendorToken}`);
    expect(res.statusCode).toBe(403);
    expect(res.body.message).toContain('University access required');
  });

  it('should reject unauthenticated requests', async () => {
    const res = await request(app).get('/api/university/streams');
    expect(res.statusCode).toBe(401);
  });

  it('should allow university vendor access', async () => {
    const res = await request(app)
      .get('/api/university/streams')
      .set('Authorization', `Bearer ${uniToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.streams).toBeDefined();
  });
});

// ============ Curriculum CRUD ============
describe('Curriculum Management', () => {
  let streamId, semesterId, courseId;

  it('should create a stream', async () => {
    const res = await request(app)
      .post('/api/university/streams')
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ name: 'B.Tech CSE', description: 'Computer Science' });
    expect(res.statusCode).toBe(201);
    expect(res.body.data.stream.name).toBe('B.Tech CSE');
    streamId = res.body.data.stream._id;
  });

  it('should list streams', async () => {
    const res = await request(app)
      .get('/api/university/streams')
      .set('Authorization', `Bearer ${uniToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.streams).toHaveLength(1);
  });

  it('should create a semester under stream', async () => {
    const res = await request(app)
      .post(`/api/university/streams/${streamId}/semesters`)
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ name: 'Semester 1', number: 1 });
    expect(res.statusCode).toBe(201);
    expect(res.body.data.semester.number).toBe(1);
    semesterId = res.body.data.semester._id;
  });

  it('should reject duplicate semester number', async () => {
    const res = await request(app)
      .post(`/api/university/streams/${streamId}/semesters`)
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ name: 'Semester 1 Again', number: 1 });
    expect(res.statusCode).toBe(400);
  });

  it('should create a course under semester', async () => {
    const res = await request(app)
      .post(`/api/university/semesters/${semesterId}/courses`)
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ name: 'Data Structures', code: 'CS201' });
    expect(res.statusCode).toBe(201);
    expect(res.body.data.course.code).toBe('CS201');
    courseId = res.body.data.course._id;
  });

  it('should reject invalid ObjectId params', async () => {
    const res = await request(app)
      .get('/api/university/streams/invalid-id/semesters')
      .set('Authorization', `Bearer ${uniToken}`);
    expect(res.statusCode).toBe(400);
  });

  it('should deactivate stream (cascades to semesters/courses)', async () => {
    const res = await request(app)
      .delete(`/api/university/streams/${streamId}`)
      .set('Authorization', `Bearer ${uniToken}`);
    expect(res.statusCode).toBe(200);
  });
});

// ============ Teacher Management ============
describe('Teacher Management', () => {
  let teacherId;

  it('should invite a teacher', async () => {
    const res = await request(app)
      .post('/api/university/teachers/invite')
      .set('Authorization', `Bearer ${uniToken}`)
      .send({
        email: 'newteacher@test.com',
        name: 'Dr. Test',
        department: 'CS',
        designation: 'Professor',
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.data.teacher.email).toBe('newteacher@test.com');
    teacherId = res.body.data.teacher.id;
  });

  it('should reject duplicate teacher email', async () => {
    const res = await request(app)
      .post('/api/university/teachers/invite')
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ email: 'newteacher@test.com', name: 'Another' });
    expect(res.statusCode).toBe(400);
  });

  it('should list teachers', async () => {
    const res = await request(app)
      .get('/api/university/teachers')
      .set('Authorization', `Bearer ${uniToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.teachers.length).toBeGreaterThanOrEqual(1);
  });

  it('should deactivate a teacher', async () => {
    const res = await request(app)
      .put(`/api/university/teachers/${teacherId}`)
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ status: 'inactive' });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.teacher.status).toBe('inactive');
  });

  it('should remove a teacher', async () => {
    const res = await request(app)
      .delete(`/api/university/teachers/${teacherId}`)
      .set('Authorization', `Bearer ${uniToken}`);
    expect(res.statusCode).toBe(200);
  });
});

// ============ Invite Codes ============
describe('Invite Code Management', () => {
  let codeId;

  it('should create an invite code', async () => {
    const res = await request(app)
      .post('/api/university/invite-codes')
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ label: 'CSE 2026 Batch', maxUses: 100 });
    expect(res.statusCode).toBe(201);
    expect(res.body.data.inviteCode.code).toBeDefined();
    expect(res.body.data.inviteCode.label).toBe('CSE 2026 Batch');
    codeId = res.body.data.inviteCode._id;
  });

  it('should create a custom code', async () => {
    const res = await request(app)
      .post('/api/university/invite-codes')
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ code: 'IITD2026', label: 'Custom Code' });
    expect(res.statusCode).toBe(201);
    expect(res.body.data.inviteCode.code).toBe('IITD2026');
  });

  it('should list invite codes', async () => {
    const res = await request(app)
      .get('/api/university/invite-codes')
      .set('Authorization', `Bearer ${uniToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.inviteCodes.length).toBeGreaterThanOrEqual(2);
  });

  it('should deactivate an invite code', async () => {
    const res = await request(app)
      .put(`/api/university/invite-codes/${codeId}`)
      .set('Authorization', `Bearer ${uniToken}`)
      .send({ isActive: false });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.inviteCode.isActive).toBe(false);
  });
});

// ============ Analytics ============
describe('University Analytics', () => {
  it('should return university analytics', async () => {
    const res = await request(app)
      .get('/api/university/analytics/overview')
      .set('Authorization', `Bearer ${uniToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.stats).toBeDefined();
    expect(res.body.data.stats.totalBooks).toBeDefined();
    expect(res.body.data.stats.totalTeachers).toBeDefined();
    expect(res.body.data.stats.enrolledStudents).toBeDefined();
  });
});
