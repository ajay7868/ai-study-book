const rateLimit = require('express-rate-limit');
const { RATE_LIMIT } = require('../utils/constants');

const createLimiter = (config, message) => rateLimit({
  windowMs: config.windowMs,
  max: config.max,
  message: { success: false, message },
  standardHeaders: true,
  legacyHeaders: false,
});

const createUserLimiter = (config, message) => rateLimit({
  windowMs: config.windowMs,
  max: config.max,
  keyGenerator: (req) => req.user?.id?.toString() || req.ip,
  validate: false,
  message: { success: false, message },
  standardHeaders: true,
  legacyHeaders: false,
});

const otpLimiter = createLimiter(RATE_LIMIT.OTP, 'Too many OTP requests. Please try again after 15 minutes.');
const authLimiter = createLimiter(RATE_LIMIT.AUTH, 'Too many authentication attempts. Please try again after 15 minutes.');
const globalLimiter = createLimiter(RATE_LIMIT.GLOBAL, 'Too many requests. Please slow down.');
const writeLimiter = createUserLimiter(RATE_LIMIT.WRITE, 'Too many write operations. Please wait before trying again.');
const expensiveOpLimiter = createUserLimiter(RATE_LIMIT.EXPENSIVE, 'Rate limit reached for this operation. Please try again later.');
const streamLimiter = createUserLimiter(RATE_LIMIT.STREAM, 'Too many streaming requests. Please wait.');
const aiLimiter = createUserLimiter(RATE_LIMIT.AI, 'AI request limit reached. Please wait before trying again.');
const readerLimiter = createUserLimiter(RATE_LIMIT.READER, 'Too many page requests. Please slow down.');

module.exports = { otpLimiter, authLimiter, globalLimiter, writeLimiter, expensiveOpLimiter, streamLimiter, aiLimiter, readerLimiter };
