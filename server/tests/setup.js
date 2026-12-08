/**
 * Shared test setup — connects to in-memory MongoDB,
 * seeds base data, and provides helper utilities.
 */
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';
process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { generateToken } = require('../src/services/tokenService');

const Admin = require('../src/models/Admin');
const User = require('../src/models/User');
const Vendor = require('../src/models/Vendor');
const Teacher = require('../src/models/Teacher');
const Category = require('../src/models/Category');
const Book = require('../src/models/Book');
const Stream = require('../src/models/Stream');
const Semester = require('../src/models/Semester');
const Course = require('../src/models/Course');
const UniversityInviteCode = require('../src/models/UniversityInviteCode');
const UserUniversity = require('../src/models/UserUniversity');

let mongod;

// mongodb >= 7.9 loads `os` with a dynamic import(), which Jest's CommonJS sandbox
// rejects; the driver then sends empty handshake metadata and mongod refuses the connection.
const { OPTIONS: DRIVER_OPTIONS } = require('mongodb/lib/connection_string');
const runtimeAdapterOptions = 'runtimeAdapters' in DRIVER_OPTIONS ? { runtimeAdapters: { os: require('os') } } : {};

const connectDB = async () => {
  mongod = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  await mongoose.connect(mongod.getUri(), {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    ...runtimeAdapterOptions,
  });
  // Ensure all indexes are built before tests run
  await Promise.all(
    Object.values(mongoose.connection.models).map((model) => model.ensureIndexes())
  );
};

const disconnectDB = async () => {
  await mongoose.connection.close();
  if (mongod) await mongod.stop();
};

const clearDB = async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
};

// ── Seed Helpers ────────────────────────────────────────────

const seedAdmin = async () => {
  const admin = await Admin.create({
    email: 'admin@test.com',
    password: 'admin12345678',
    name: 'Test Admin',
    role: 'admin',
  });
  const token = generateToken({ id: admin._id, role: 'admin' });
  return { admin, token };
};

const seedUser = async (phone = '+919999999999') => {
  const user = await User.create({ phone, name: 'Test User' });
  const token = generateToken({ id: user._id, role: 'user' });
  return { user, token };
};

const seedCategory = async (name = 'Engineering') => {
  return Category.create({ name, slug: name.toLowerCase().replace(/\s+/g, '-') });
};

const seedUniversity = async () => {
  const vendor = await Vendor.create({
    email: 'university@test.com',
    password: 'uni12345678',
    name: 'University Admin',
    phone: '+919000000001',
    businessName: 'Test University',
    businessType: 'institution',
    status: 'approved',
    approvedAt: new Date(),
  });
  const token = generateToken({ id: vendor._id, role: 'vendor' });
  return { vendor, token };
};

const seedVendor = async () => {
  const vendor = await Vendor.create({
    email: 'vendor@test.com',
    password: 'vendor12345678',
    name: 'Test Vendor',
    phone: '+919000000002',
    businessName: 'Test Publisher',
    businessType: 'author',
    status: 'approved',
    approvedAt: new Date(),
  });
  const token = generateToken({ id: vendor._id, role: 'vendor' });
  return { vendor, token };
};

const seedTeacher = async (universityId) => {
  const teacher = await Teacher.create({
    email: 'teacher@test.com',
    password: 'teacher12345678',
    name: 'Test Teacher',
    phone: '+919000000003',
    university: universityId,
    department: 'Computer Science',
    designation: 'Professor',
    status: 'active',
    acceptedAt: new Date(),
  });
  const token = generateToken({ id: teacher._id, role: 'teacher' });
  return { teacher, token };
};

const seedStream = async (universityId, name = 'B.Tech CSE') => {
  return Stream.create({ name, university: universityId });
};

const seedSemester = async (streamId, universityId, number = 1) => {
  return Semester.create({
    name: `Semester ${number}`,
    number,
    stream: streamId,
    university: universityId,
  });
};

const seedCourse = async (semesterId, streamId, universityId) => {
  return Course.create({
    name: 'Data Structures',
    code: 'CS201',
    semester: semesterId,
    stream: streamId,
    university: universityId,
  });
};

const seedInviteCode = async (universityId) => {
  return UniversityInviteCode.create({
    code: 'TESTCODE',
    university: universityId,
    createdBy: universityId,
    label: 'Test Batch',
  });
};

const seedPrivateBook = async (universityId, categoryId, teacherId = null) => {
  return Book.create({
    title: 'Private University Book',
    author: 'Test Author',
    description: 'A private test book',
    category: categoryId,
    pdfFile: '/tmp/test.pdf',
    totalPages: 10,
    previewPages: 2,
    isFree: true,
    price: 0,
    isPublished: true,
    visibility: 'private',
    university: universityId,
    teacher: teacherId,
    approvalStatus: 'approved',
  });
};

module.exports = {
  connectDB,
  disconnectDB,
  clearDB,
  seedAdmin,
  seedUser,
  seedCategory,
  seedUniversity,
  seedVendor,
  seedTeacher,
  seedStream,
  seedSemester,
  seedCourse,
  seedInviteCode,
  seedPrivateBook,
};
