const request = require('supertest');
const app = require('../src/app');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedUser,
  seedAdmin,
  seedVendor,
  seedUniversity,
  seedTeacher,
} = require('./setup');

jest.setTimeout(30000);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const WRITES = [
  ['post', '/api/admin/coupons'],
  ['put', '/api/vendor/me'],
  ['put', '/api/teacher/me'],
];

describe('Role guards', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  it('rejects a missing token and a student token on admin, vendor, and teacher writes', async () => {
    const { token } = await seedUser('+919810000222');

    for (const [method, url] of WRITES) {
      const anonymous = await request(app)[method](url).send({});
      expect(anonymous.statusCode).toBe(401);

      const student = await request(app)[method](url).set(auth(token)).send({});
      expect(student.statusCode).toBe(403);
    }
  });

  it('lets each role read its own book list', async () => {
    const admin = await seedAdmin();
    const vendor = await seedVendor();
    const university = await seedUniversity();
    const teacher = await seedTeacher(university.vendor._id);

    const adminBooks = await request(app).get('/api/admin/books').set(auth(admin.token));
    expect(adminBooks.statusCode).toBe(200);
    expect(Array.isArray(adminBooks.body.data.books)).toBe(true);

    const vendorBooks = await request(app).get('/api/vendor/books').set(auth(vendor.token));
    expect(vendorBooks.statusCode).toBe(200);
    expect(Array.isArray(vendorBooks.body.data.books)).toBe(true);

    const teacherBooks = await request(app).get('/api/teacher/books').set(auth(teacher.token));
    expect(teacherBooks.statusCode).toBe(200);
    expect(Array.isArray(teacherBooks.body.data.books)).toBe(true);
  });
});
