const request = require('supertest');
require('dotenv').config();

jest.setTimeout(30000);

// Mock the firebase admin config helper BEFORE importing app
const firebaseAdmin = require('../src/config/firebaseAdmin');
jest.spyOn(firebaseAdmin, 'verifyFirebaseIdToken').mockImplementation(async (idToken) => {
  if (idToken === 'valid-token') {
    return { phone_number: '+919999999999' };
  }
  if (idToken === 'no-phone-token') {
    return {};
  }
  throw new Error('Token expired or invalid');
});

const app = require('../src/app');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../src/models/User');

let mongod;

beforeAll(async () => {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    mongod = await MongoMemoryServer.create({
      instance: { ip: '127.0.0.1' },
    });
  }
  // See tests/setup.js: mongodb >= 7.9 needs the os adapter passed in under Jest.
  const { OPTIONS } = require('mongodb/lib/connection_string');
  await mongoose.connect(mongoUri || mongod.getUri(), {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    ...('runtimeAdapters' in OPTIONS ? { runtimeAdapters: { os: require('os') } } : {}),
  });
});

afterAll(async () => {
  await mongoose.connection.close();
  if (mongod) {
    await mongod.stop();
  }
});

describe('POST /api/auth/firebase-verify', () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  it('should reject requests without idToken', async () => {
    const res = await request(app)
      .post('/api/auth/firebase-verify')
      .send({});
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('should verify token, create a new user, and return JWT if valid', async () => {
    const res = await request(app)
      .post('/api/auth/firebase-verify')
      .send({ idToken: 'valid-token' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.phone).toBe('+919999999999');
    expect(res.body.data.user.isNewUser).toBe(true);

    const userInDb = await User.findOne({ phone: '+919999999999' });
    expect(userInDb).toBeDefined();
  });

  it('should sign in existing user and not mark as isNewUser', async () => {
    await User.create({ phone: '+919999999999', name: 'Existing User' });

    const res = await request(app)
      .post('/api/auth/firebase-verify')
      .send({ idToken: 'valid-token' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.phone).toBe('+919999999999');
    expect(res.body.data.user.isNewUser).toBe(false);
  });

  it('should fail verification if token is invalid', async () => {
    const res = await request(app)
      .post('/api/auth/firebase-verify')
      .send({ idToken: 'invalid-token' });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should fail verification if phone number is missing from token', async () => {
    const res = await request(app)
      .post('/api/auth/firebase-verify')
      .send({ idToken: 'no-phone-token' });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
