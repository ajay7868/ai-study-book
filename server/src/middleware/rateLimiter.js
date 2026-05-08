const rateLimit = require('express-rate-limit');
const { RATE_LIMIT, DISABLE_RATE_LIMITS } = require('../utils/constants');

const noop = (req, res, next) => next();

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

const otpLimiterCore = createLimiter(RATE_LIMIT.OTP, 'Too many OTP requests. Please try again after 15 minutes.');
const authLimiterCore = createLimiter(RATE_LIMIT.AUTH, 'Too many authentication attempts. Please try again after 15 minutes.');
const globalLimiterCore = createLimiter(RATE_LIMIT.GLOBAL, 'Too many requests. Please slow down.');
const writeLimiterCore = createUserLimiter(RATE_LIMIT.WRITE, 'Too many write operations. Please wait before trying again.');
const expensiveOpLimiterCore = createUserLimiter(RATE_LIMIT.EXPENSIVE, 'Rate limit reached for this operation. Please try again later.');
const streamLimiterCore = createUserLimiter(RATE_LIMIT.STREAM, 'Too many streaming requests. Please wait.');
const aiLimiterCore = createUserLimiter(RATE_LIMIT.AI, 'AI request limit reached. Please wait before trying again.');
const readerLimiterCore = createUserLimiter(RATE_LIMIT.READER, 'Too many page requests. Please slow down.');

const pick = (mw) => (DISABLE_RATE_LIMITS ? noop : mw);

const otpLimiter = pick(otpLimiterCore);
const authLimiter = pick(authLimiterCore);
const globalLimiter = pick(globalLimiterCore);
const writeLimiter = pick(writeLimiterCore);
const expensiveOpLimiter = pick(expensiveOpLimiterCore);
const streamLimiter = pick(streamLimiterCore);
const aiLimiter = pick(aiLimiterCore);
const readerLimiter = pick(readerLimiterCore);

module.exports = { otpLimiter, authLimiter, globalLimiter, writeLimiter, expensiveOpLimiter, streamLimiter, aiLimiter, readerLimiter };
