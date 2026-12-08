jest.mock('../src/services/paymentService', () => ({
  createRazorpayOrder: jest.fn(),
  verifyRazorpaySignature: jest.fn().mockReturnValue(true),
  verifyRazorpayWebhook: jest.fn().mockReturnValue(true),
}));

const request = require('supertest');
const { createCanvas } = require('canvas');
const app = require('../src/app');
const Book = require('../src/models/Book');
const Order = require('../src/models/Order');
const User = require('../src/models/User');
const Vendor = require('../src/models/Vendor');
const ReadingProgress = require('../src/models/ReadingProgress');
const Doubt = require('../src/models/Doubt');
const Bookmark = require('../src/models/Bookmark');
const { createRazorpayOrder } = require('../src/services/paymentService');
const { generateToken } = require('../src/services/tokenService');
const {
  connectDB,
  disconnectDB,
  clearDB,
  seedUser,
  seedCategory,
  seedAdmin,
  seedUniversity,
  seedTeacher,
} = require('./setup');

jest.setTimeout(30000);

let razorpaySeq = 0;

const paidBook = (categoryId, extra = {}) => Book.create({
  title: extra.title || 'Paid Reader',
  author: 'Author',
  description: 'Paid',
  category: categoryId,
  pdfFile: '/tmp/test.pdf',
  totalPages: extra.totalPages || 40,
  previewPages: extra.previewPages || 3,
  isFree: false,
  price: 5000,
  isPublished: true,
  approvalStatus: 'approved',
  ...extra,
});

describe('Launch-critical gaps', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    await clearDB();
    razorpaySeq = 0;
    createRazorpayOrder.mockImplementation(async () => {
      razorpaySeq += 1;
      return { id: `rzp_launch_${razorpaySeq}` };
    });
  });

  it('continue reading uses lastPageRead in the reader link', async () => {
    const { user, token } = await seedUser('+919811100001');
    const category = await seedCategory('Continue');
    const book = await Book.create({
      title: 'Continue Physics',
      author: 'Pathshala',
      description: 'Progress book',
      category: category._id,
      pdfFile: '/tmp/test.pdf',
      totalPages: 80,
      previewPages: 2,
      isFree: true,
      price: 0,
      isPublished: true,
    });
    await ReadingProgress.create({
      user: user._id,
      book: book._id,
      lastPageRead: 17,
      pagesVisited: [1, 17],
    });

    const res = await request(app)
      .get('/api/dashboard/student')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.continueReading[0].lastPageRead).toBe(17);
    expect(res.body.data.continueReading[0].readHref).toBe(`/read/${book.slug}?page=17`);
    expect(res.body.data.nextAction.href).toBe(`/read/${book.slug}?page=17`);
  });

  it('watermark helper puts different positions for two user ids and does not change the cache key', async () => {
    const { watermarkPlacement, watermarkLabel, stampPageImage, buildRenderCacheName } = require('../src/utils/pageWatermark');
    const first = watermarkPlacement('64b0a1c2d3e4f5a6b7c8d9e1');
    const second = watermarkPlacement('64b0a1c2d3e4f5a6b7c8d9e2');
    expect(first).not.toEqual(second);
    expect(watermarkPlacement('64b0a1c2d3e4f5a6b7c8d9e1')).toEqual(first);

    const keyA = buildRenderCacheName({ version: 4, pageNumber: 9, scaleTag: 200, format: 'png', userId: '64b0a1c2d3e4f5a6b7c8d9e1' });
    const keyB = buildRenderCacheName({ version: 4, pageNumber: 9, scaleTag: 200, format: 'png', userId: '64b0a1c2d3e4f5a6b7c8d9e2' });
    expect(keyA).toBe(keyB);
    expect(keyA).toBe('v-4-page-9-200.png');
    expect(keyA).not.toMatch(/64b0/);

    const phone = '+919876543210';
    const label = watermarkLabel({ userId: '64b0a1c2d3e4f5a6b7c8d9e1', phone });
    expect(label).toBe('d9e1 3210');
    expect(label).not.toContain('987654');
    expect(watermarkLabel({ userId: '64b0a1c2d3e4f5a6b7c8d9e1' })).toBe('d9e1');

    const canvas = createCanvas(180, 120);
    const raw = canvas.toBuffer('image/png');
    const stampedA = await stampPageImage(raw, 'png', watermarkLabel({ userId: '64b0a1c2d3e4f5a6b7c8d9e1', phone }), first);
    const stampedB = await stampPageImage(raw, 'png', watermarkLabel({ userId: '64b0a1c2d3e4f5a6b7c8d9e2', phone: '+919111122222' }), second);
    expect(Buffer.compare(stampedA.buffer, stampedB.buffer)).not.toBe(0);
    expect(Buffer.compare(stampedA.buffer, raw)).not.toBe(0);
  });

  it('revoke removes purchased access and leaves preview', async () => {
    const { user, token } = await seedUser('+919811100002');
    const { token: adminToken } = await seedAdmin();
    const category = await seedCategory('Revoke');
    const book = await paidBook(category._id, { title: 'Revoke Me', totalPages: 30, previewPages: 3 });
    await User.updateOne({ _id: user._id }, { $addToSet: { purchasedBooks: book._id } });
    const order = await Order.create({
      user: user._id,
      book: book._id,
      amount: 5000,
      originalAmount: 5000,
      razorpayOrderId: 'rzp_revoke_1',
      status: 'paid',
      paidAt: new Date(),
    });

    const before = await request(app)
      .get(`/api/reader/${book._id}/info`)
      .set('Authorization', `Bearer ${token}`);
    expect(before.body.data.hasFullAccess).toBe(true);

    const revoked = await request(app)
      .post(`/api/admin/orders/${order._id}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(revoked.statusCode).toBe(200);
    expect(revoked.body.success).toBe(true);

    const after = await request(app)
      .get(`/api/reader/${book._id}/info`)
      .set('Authorization', `Bearer ${token}`);
    expect(after.statusCode).toBe(200);
    expect(after.body.data.hasFullAccess).toBe(false);
    expect(after.body.data.accessiblePages).toBe(3);

    const fresh = await User.findById(user._id);
    expect(fresh.purchasedBooks.map(String)).not.toContain(String(book._id));
  });

  it('vendor reading stats are isolated and count 25, 50, and 100 percent', async () => {
    const category = await seedCategory('Vendor Proof');
    const vendorA = await Vendor.create({
      email: 'proof-a@test.com',
      password: 'vendor12345678',
      name: 'Vendor A',
      phone: '+919100000001',
      businessName: 'Proof A',
      businessType: 'author',
      status: 'approved',
      approvedAt: new Date(),
    });
    const vendorB = await Vendor.create({
      email: 'proof-b@test.com',
      password: 'vendor12345678',
      name: 'Vendor B',
      phone: '+919100000002',
      businessName: 'Proof B',
      businessType: 'author',
      status: 'approved',
      approvedAt: new Date(),
    });
    const tokenA = generateToken({ id: vendorA._id, role: 'vendor' });
    const bookA = await paidBook(category._id, { title: 'Vendor A Book', vendor: vendorA._id, totalPages: 100, previewPages: 5 });
    const bookB = await paidBook(category._id, { title: 'Vendor B Book', vendor: vendorB._id, totalPages: 100, previewPages: 5 });

    const buyers = [];
    for (let i = 0; i < 3; i += 1) {
      const seeded = await seedUser(`+91982220000${i}`);
      buyers.push(seeded.user);
      await Order.create({
        user: seeded.user._id,
        book: bookA._id,
        vendor: vendorA._id,
        amount: 5000,
        originalAmount: 5000,
        razorpayOrderId: `rzp_proof_a_${i}`,
        status: 'paid',
        paidAt: new Date(),
      });
    }
    const outsider = await seedUser('+919822200009');
    await Order.create({
      user: outsider.user._id,
      book: bookB._id,
      vendor: vendorB._id,
      amount: 5000,
      originalAmount: 5000,
      razorpayOrderId: 'rzp_proof_b_0',
      status: 'paid',
      paidAt: new Date(),
    });

    const visit = (count) => Array.from({ length: count }, (_, n) => n + 1);
    await ReadingProgress.create({ user: buyers[0]._id, book: bookA._id, lastPageRead: 25, pagesVisited: visit(25) });
    await ReadingProgress.create({ user: buyers[1]._id, book: bookA._id, lastPageRead: 50, pagesVisited: visit(50) });
    await ReadingProgress.create({ user: buyers[2]._id, book: bookA._id, lastPageRead: 100, pagesVisited: visit(100) });
    await ReadingProgress.create({ user: outsider.user._id, book: bookB._id, lastPageRead: 100, pagesVisited: visit(100) });

    await Doubt.create({ book: bookA._id, pageNumber: 8, user: buyers[0]._id, question: 'secret doubt one' });
    await Doubt.create({ book: bookA._id, pageNumber: 8, user: buyers[1]._id, question: 'secret doubt two' });
    await Doubt.create({ book: bookA._id, pageNumber: 3, user: buyers[2]._id, question: 'secret doubt three' });
    await Bookmark.create({ book: bookA._id, pageNumber: 12, user: buyers[0]._id, label: 'private mark' });
    await Bookmark.create({ book: bookA._id, pageNumber: 12, user: buyers[1]._id, label: 'private mark 2' });
    await Doubt.create({ book: bookB._id, pageNumber: 1, user: outsider.user._id, question: 'other vendor doubt' });

    const res = await request(app)
      .get('/api/vendor/dashboard')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    const proof = res.body.data.readingProof;
    expect(proof).toHaveLength(1);
    expect(proof[0].title).toBe('Vendor A Book');
    expect(String(proof[0].bookId)).toBe(String(bookA._id));
    expect(proof[0].bought).toBe(3);
    expect(proof[0].reached25).toBe(3);
    expect(proof[0].reached50).toBe(2);
    expect(proof[0].reached100).toBe(1);
    expect(proof[0].topDoubtPages[0]).toEqual({ pageNumber: 8, count: 2 });
    expect(proof[0].topBookmarkPages[0]).toEqual({ pageNumber: 12, count: 2 });
    expect(JSON.stringify(proof)).not.toMatch(/secret doubt|private mark|\+919/);
    expect(JSON.stringify(proof)).not.toContain(String(bookB._id));
  });

  it('retry on an already-paid order does not double-grant', async () => {
    const { user, token } = await seedUser('+919811100003');
    const category = await seedCategory('Retry');
    const book = await paidBook(category._id, { title: 'Retry Book' });

    const created = await request(app)
      .post('/api/orders/create')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookId: book._id.toString() });
    expect(created.statusCode).toBe(201);

    const verified = await request(app)
      .post('/api/orders/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({
        razorpayOrderId: created.body.data.razorpayOrderId,
        razorpayPaymentId: 'pay_launch_1',
        razorpaySignature: 'sig_launch_1',
      });
    expect(verified.statusCode).toBe(200);

    const callsAfterPay = createRazorpayOrder.mock.calls.length;
    const retry = await request(app)
      .post(`/api/orders/${created.body.data.orderId}/retry`)
      .set('Authorization', `Bearer ${token}`);

    expect(retry.statusCode).toBe(200);
    expect(retry.body.data.alreadyPaid).toBe(true);
    expect(createRazorpayOrder.mock.calls.length).toBe(callsAfterPay);
    const fresh = await User.findById(user._id);
    expect(fresh.purchasedBooks).toHaveLength(1);
    expect(await Order.countDocuments({ user: user._id, book: book._id, status: 'paid' })).toBe(1);
  });

  it('a failed order stays unpaid and a retry starts one new attempt', async () => {
    const { token } = await seedUser('+919811100004');
    const category = await seedCategory('Failed Pay');
    const book = await paidBook(category._id, { title: 'UPI Fail Book' });
    const { verifyRazorpaySignature } = require('../src/services/paymentService');
    verifyRazorpaySignature.mockReturnValueOnce(false);

    const created = await request(app)
      .post('/api/orders/create')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookId: book._id.toString() });
    const failed = await request(app)
      .post('/api/orders/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({
        razorpayOrderId: created.body.data.razorpayOrderId,
        razorpayPaymentId: 'pay_upi_fail',
        razorpaySignature: 'bad',
      });
    expect(failed.statusCode).toBe(400);

    const status = await request(app)
      .get(`/api/orders/${created.body.data.orderId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(status.statusCode).toBe(200);
    expect(status.body.data.order.paymentState).toBe('failed');
    expect(status.body.data.order.status).not.toBe('paid');

    const retry = await request(app)
      .post(`/api/orders/${created.body.data.orderId}/retry`)
      .set('Authorization', `Bearer ${token}`);
    expect(retry.statusCode).toBe(200);
    expect(retry.body.data.paymentState).toBe('pending');
    expect(retry.body.data.razorpayOrderId).not.toBe(created.body.data.razorpayOrderId);
    expect(await Order.countDocuments({ book: book._id })).toBe(1);
  });

  it('admin mark-paid grants the book once', async () => {
    const { user } = await seedUser('+919811100005');
    const { token: adminToken } = await seedAdmin();
    const category = await seedCategory('Manual');
    const vendor = await Vendor.create({
      email: 'manual-vendor@test.com',
      password: 'vendor12345678',
      name: 'Manual Vendor',
      phone: '+919100000099',
      businessName: 'Manual',
      businessType: 'author',
      status: 'approved',
      approvedAt: new Date(),
    });
    const book = await paidBook(category._id, { title: 'Manual Unlock', vendor: vendor._id });
    const order = await Order.create({
      user: user._id,
      book: book._id,
      amount: 5000,
      originalAmount: 5000,
      razorpayOrderId: 'rzp_manual_1',
      status: 'failed',
    });

    const first = await request(app)
      .post(`/api/admin/orders/${order._id}/unlock`)
      .set('Authorization', `Bearer ${adminToken}`);
    const second = await request(app)
      .post(`/api/admin/orders/${order._id}/unlock`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(second.body.data.alreadyPaid).toBe(true);
    const fresh = await User.findById(user._id);
    expect(fresh.purchasedBooks.map(String)).toEqual([String(book._id)]);
    const paid = await Order.findById(order._id);
    expect(paid.status).toBe('paid');
    const freshVendor = await Vendor.findById(vendor._id);
    expect(freshVendor.totalSales).toBe(1);
  });

  it('a PYQ tag increments N and is hidden when the page is locked', async () => {
    const { token: studentToken } = await seedUser('+919811100006');
    const { vendor } = await seedUniversity();
    const { teacher, token: teacherToken } = await seedTeacher(vendor._id);
    const category = await seedCategory('PYQ');
    const book = await paidBook(category._id, {
      title: 'PYQ Book',
      teacher: teacher._id,
      university: vendor._id,
      totalPages: 20,
      previewPages: 2,
    });

    const first = await request(app)
      .post(`/api/teacher/books/${book._id}/pyq`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ pageNumber: 2, year: 2023, label: 'Q12' });
    const second = await request(app)
      .post(`/api/teacher/books/${book._id}/pyq`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ pageNumber: 2, year: 2024, label: 'Q3' });
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);

    await request(app)
      .post(`/api/teacher/books/${book._id}/pyq`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ pageNumber: 9, year: 2022, label: 'Q1' });

    const open = await request(app)
      .get(`/api/reader/${book._id}/page/2/pyq`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(open.statusCode).toBe(200);
    expect(open.body.data.count).toBe(2);
    expect(open.body.data.labels).toEqual(expect.arrayContaining(['PYQ 2023 Q12', 'PYQ 2024 Q3']));

    const locked = await request(app)
      .get(`/api/reader/${book._id}/page/9/pyq`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(locked.statusCode).toBe(403);
    expect(JSON.stringify(locked.body)).not.toMatch(/Q1|2022/);

    const stranger = await Vendor.create({
      email: 'other-vendor@test.com',
      password: 'vendor12345678',
      name: 'Other',
      phone: '+919100000077',
      businessName: 'Other',
      businessType: 'author',
      status: 'approved',
      approvedAt: new Date(),
    });
    const otherToken = generateToken({ id: stranger._id, role: 'vendor' });
    const denied = await request(app)
      .post(`/api/vendor/books/${book._id}/pyq`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ pageNumber: 2, year: 2023, label: 'Q9' });
    expect(denied.statusCode).toBe(403);
  });

  it('includes a chapter heading in the same book search', async () => {
    const { token } = await seedUser('+919811100007');
    const category = await seedCategory('Search Heading');
    const book = await Book.create({
      title: 'Outlined Book',
      author: 'Author',
      description: 'Outline',
      category: category._id,
      pdfFile: '/tmp/test.pdf',
      totalPages: 20,
      previewPages: 2,
      isFree: false,
      price: 1000,
      isPublished: true,
      chaptersReady: true,
      chapters: [{ title: 'Thermodynamics Laws', startPage: 8 }],
    });

    const res = await request(app)
      .get(`/api/reader/${book._id}/search`)
      .query({ q: 'Thermodynamics' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.results).toEqual([
      { pageNumber: 8, locked: true },
    ]);
  });
});
