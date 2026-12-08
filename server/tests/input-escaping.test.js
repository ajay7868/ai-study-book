const request = require('supertest');

const mockSendMail = jest.fn().mockResolvedValue({});
jest.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: mockSendMail }) }));

const app = require('../src/app');
const { connectDB, disconnectDB, clearDB, seedUser, seedCategory } = require('./setup');
const Admin = require('../src/models/Admin');
const Book = require('../src/models/Book');
const Note = require('../src/models/Note');
const Vendor = require('../src/models/Vendor');
const { escapeHtml, unescapeLegacyHtml } = require('../src/utils/html');
const { unescapeLegacyData } = require('../src/scripts/unescapeLegacyHtml');

jest.setTimeout(30000);

const SPECIAL_PASSWORD = `P@ss<w>rd&"'42`;

beforeAll(async () => {
  await connectDB();
});

afterAll(async () => {
  await disconnectDB();
});

beforeEach(async () => {
  await clearDB();
});

describe('request bodies are stored as typed', () => {
  it('vendor with special characters in password and business name can register and log in', async () => {
    const reg = await request(app).post('/api/vendor/register').send({
      email: 'special@test.com',
      password: SPECIAL_PASSWORD,
      name: 'Tom & Jerry',
      phone: '+919000000099',
      businessName: `Tom & Jerry's <Books>`,
      termsAccepted: true,
    });
    expect(reg.statusCode).toBe(201);

    const stored = await Vendor.findOne({ email: 'special@test.com' });
    expect(stored.businessName).toBe(`Tom & Jerry's <Books>`);
    stored.status = 'approved';
    await stored.save();

    const login = await request(app)
      .post('/api/vendor/login')
      .send({ email: 'special@test.com', password: SPECIAL_PASSWORD });
    expect(login.statusCode).toBe(200);
    expect(login.body.data.token).toBeTruthy();

    const wrong = await request(app)
      .post('/api/vendor/login')
      .send({ email: 'special@test.com', password: escapeHtml(SPECIAL_PASSWORD) + 'x' });
    expect(wrong.statusCode).toBe(401);
  });

  it('accounts whose hash was made from the old escaped password still log in', async () => {
    await Admin.create({
      email: 'legacy@test.com',
      password: escapeHtml(SPECIAL_PASSWORD),
      name: 'Legacy Admin',
    });

    const res = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'legacy@test.com', password: SPECIAL_PASSWORD });
    expect(res.statusCode).toBe(200);
  });

  it('a note with <b>& round-trips unchanged', async () => {
    const { token } = await seedUser('+919444444444');
    const category = await seedCategory('Escapes');
    const book = await Book.create({
      title: 'Escapes',
      author: 'Pathshala',
      category: category._id,
      pdfFile: '/tmp/escapes.pdf',
      totalPages: 3,
      isFree: true,
      isPublished: true,
    });
    const content = `<b>Ohm's law</b> & "V = IR"`;

    const created = await request(app)
      .post(`/api/notes/${book._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ pageNumber: 1, content });
    expect(created.statusCode).toBe(201);
    expect(created.body.data.note.content).toBe(content);

    const listed = await request(app)
      .get(`/api/notes/${book._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(listed.statusCode).toBe(200);
    expect(listed.body.data.notes[0].content).toBe(content);
  });

  it('still strips Mongo operator keys from the body', async () => {
    await Admin.create({ email: 'ops@test.com', password: 'admin12345678', name: 'Ops' });
    const res = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'ops@test.com', password: { $ne: 'x' } });
    expect(res.statusCode).not.toBe(200);
  });
});

describe('output escaping', () => {
  it('escapes user values in teacher invite emails', async () => {
    process.env.SMTP_HOST = 'smtp.test.local';
    process.env.SMTP_USER = 'mailer';
    process.env.SMTP_PASS = 'placeholder';
    const { sendTeacherInvite } = require('../src/services/emailService');

    await sendTeacherInvite(
      't@test.com',
      '<script>alert(1)</script> Uni',
      'Ann & "Bob"',
      'token',
      'https://example.com/setup?a=1&b="x"'
    );

    const { html } = mockSendMail.mock.calls[0][0];
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; Uni');
    expect(html).toContain('Ann &amp; &quot;Bob&quot;');
    expect(html).toContain('href="https://example.com/setup?a=1&amp;b=&quot;x&quot;"');
  });
});

describe('legacy escaped data cleanup', () => {
  it('reverses exactly one escaping pass', () => {
    expect(unescapeLegacyHtml('&lt;b&gt; Tom &amp; Jerry&#x27;s &quot;x&quot;')).toBe(`<b> Tom & Jerry's "x"`);
    expect(unescapeLegacyHtml('&amp;lt;')).toBe('&lt;');
    expect(unescapeLegacyHtml(escapeHtml(SPECIAL_PASSWORD))).toBe(SPECIAL_PASSWORD);
  });

  it('dry run reports without writing; apply fixes user fields once', async () => {
    const { user } = await seedUser('+919555555555');
    const category = await seedCategory('Legacy');
    const book = await Book.create({
      title: 'Tom &amp; Jerry',
      author: 'Pathshala',
      category: category._id,
      pdfFile: '/tmp/legacy.pdf',
      totalPages: 3,
      isFree: true,
      isPublished: true,
    });
    const note = await Note.create({
      user: user._id,
      book: book._id,
      pageNumber: 1,
      content: '&lt;b&gt;bold&lt;/b&gt; &amp; more',
    });

    const log = jest.fn();
    const dry = await unescapeLegacyData({ apply: false, log });
    expect(dry).toEqual({ books: 1, notes: 1 });
    expect((await Note.findById(note._id)).content).toBe('&lt;b&gt;bold&lt;/b&gt; &amp; more');
    expect(log.mock.calls.flat().join('\n')).not.toContain('bold');

    await unescapeLegacyData({ apply: true, log });
    expect((await Note.findById(note._id)).content).toBe('<b>bold</b> & more');
    expect((await Book.findById(book._id)).title).toBe('Tom & Jerry');
  });
});
