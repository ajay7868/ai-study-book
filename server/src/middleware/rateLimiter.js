const rateLimit = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const { RATE_LIMIT, DISABLE_RATE_LIMITS } = require('../utils/constants');
const { getRedisClient, sendRedisCommand } = require('../config/redis');

const noop = (req, res, next) => next();

const redis = getRedisClient();
if (!redis && process.env.NODE_ENV === 'production') {
  console.warn('[rate-limit] REDIS_URL not set — using in-memory rate limits (per process). Run a single API instance or set REDIS_URL.');
}

/**
 * Redis store when REDIS_URL is set so limits are shared across PM2 workers
 * and servers; undefined selects express-rate-limit's in-memory store.
 * Each limiter needs its own store instance and key prefix.
 */
const createRateLimitStore = (name, client = redis) => {
  if (!client) return undefined;
  return new RedisStore({
    sendCommand: (command, ...args) => sendRedisCommand(client, command, ...args),
    prefix: `rl:${name}:`,
  });
};

// Fail open when Redis is unreachable rather than rejecting every request.
const storeOptions = (name) => {
  const store = createRateLimitStore(name);
  return store ? { store, passOnStoreError: true } : {};
};

const createLimiter = (name, config, message) => rateLimit({
  windowMs: config.windowMs,
  max: config.max,
  message: { success: false, message },
  standardHeaders: true,
  legacyHeaders: false,
  ...storeOptions(name),
});

const createUserLimiter = (name, config, message) => rateLimit({
  windowMs: config.windowMs,
  max: config.max,
  keyGenerator: (req) => req.user?.id?.toString() || req.ip,
  validate: false,
  message: { success: false, message },
  standardHeaders: true,
  legacyHeaders: false,
  ...storeOptions(name),
});

const shouldSkipGlobalIpLimit = (req) => {
  const path = (req.originalUrl || req.url || '').split('?')[0];
  if (req.method === 'GET' && /^\/api\/reader\/[^/]+\/page\/\d+/.test(path)) return true;
  if (req.method === 'PUT' && /^\/api\/progress\/[^/]+$/.test(path)) return true;
  return false;
};

const otpLimiterCore = rateLimit({
  windowMs: RATE_LIMIT.OTP.windowMs,
  max: RATE_LIMIT.OTP.max,
  // One phone, not one college NAT. Unauthenticated, so the phone in the body is the key.
  keyGenerator: (req) => {
    const phone = req.body?.phone;
    if (typeof phone === 'string' && phone.trim()) return `otp:${phone.trim()}`;
    return req.ip;
  },
  validate: false,
  message: { success: false, message: 'Too many OTP requests. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  ...storeOptions('otp'),
});
const authLimiterCore = createLimiter('auth', RATE_LIMIT.AUTH, 'Too many authentication attempts. Please try again after 15 minutes.');
const globalLimiterCore = rateLimit({
  windowMs: RATE_LIMIT.GLOBAL.windowMs,
  max: RATE_LIMIT.GLOBAL.max,
  skip: (req) => shouldSkipGlobalIpLimit(req),
  message: { success: false, message: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
  ...storeOptions('global'),
});
const writeLimiterCore = createUserLimiter('write', RATE_LIMIT.WRITE, 'Too many write operations. Please wait before trying again.');
const expensiveOpLimiterCore = createUserLimiter('expensive', RATE_LIMIT.EXPENSIVE, 'Rate limit reached for this operation. Please try again later.');
const streamLimiterCore = createUserLimiter('stream', RATE_LIMIT.STREAM, 'Too many streaming requests. Please wait.');
const aiLimiterCore = createUserLimiter('ai', RATE_LIMIT.AI, 'AI request limit reached. Please wait before trying again.');
const readerLimiterCore = createUserLimiter('reader', RATE_LIMIT.READER, 'Too many page requests. Please slow down.');

const pick = (mw) => (DISABLE_RATE_LIMITS ? noop : mw);

const otpLimiter = pick(otpLimiterCore);
const authLimiter = pick(authLimiterCore);
const globalLimiter = pick(globalLimiterCore);
const writeLimiter = pick(writeLimiterCore);
const expensiveOpLimiter = pick(expensiveOpLimiterCore);
const streamLimiter = pick(streamLimiterCore);
const aiLimiter = pick(aiLimiterCore);
const readerLimiter = pick(readerLimiterCore);

module.exports = {
  otpLimiter,
  authLimiter,
  globalLimiter,
  writeLimiter,
  expensiveOpLimiter,
  streamLimiter,
  aiLimiter,
  readerLimiter,
  shouldSkipGlobalIpLimit,
  createRateLimitStore,
  rateLimitStoreKind: redis ? 'redis' : 'memory',
};
