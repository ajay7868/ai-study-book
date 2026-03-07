const rateLimit = require('express-rate-limit');

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: {
    success: false,
    message: 'Too many OTP requests. Please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const globalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  message: {
    success: false,
    message: 'Too many requests. Please slow down.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter for write operations (create, update, delete)
const writeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 30,
  keyGenerator: (req) => req.user?.id?.toString() || req.ip,
  validate: false,
  message: {
    success: false,
    message: 'Too many write operations. Please wait before trying again.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter for expensive operations (aggregations, refreshes)
const expensiveOpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  keyGenerator: (req) => req.user?.id?.toString() || req.ip,
  validate: false,
  message: {
    success: false,
    message: 'Rate limit reached for this operation. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter for streaming/bandwidth-heavy endpoints
const streamLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  keyGenerator: (req) => req.user?.id?.toString() || req.ip,
  validate: false,
  message: {
    success: false,
    message: 'Too many streaming requests. Please wait.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { otpLimiter, authLimiter, globalLimiter, writeLimiter, expensiveOpLimiter, streamLimiter };
