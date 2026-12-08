const BlockedUser = require('../models/BlockedUser');
const { ABUSE } = require('../utils/constants');
const { shouldSkipGlobalIpLimit } = require('./rateLimiter');
const { getRedisClient } = require('../config/redis');

/**
 * Smart Abuse Protection Middleware
 *
 * Tracks violations per user/IP. Progressive punishment:
 * - 1st violation: Warning logged
 * - 2nd violation: 15 min block
 * - 3rd violation: 1 hour block
 * - 4th violation: 24 hour block
 * - 5th violation: 7 day block (effectively permanent for abusers)
 *
 * A "violation" = exceeding the rate limit within a time window.
 *
 * Reader page GETs are excluded here — they already use `readerLimiter` on the route.
 * Counting them in the same bucket as all other API calls caused normal reading to trip limits.
 */

// In-memory request counters (reset periodically). Used when REDIS_URL is unset
// or Redis errors; with Redis the window is shared by every instance.
const requestCounts = new Map();
const { WINDOW_MS, MAX_REQUESTS, BLOCK_DURATIONS, CLEANUP_INTERVAL_MS } = ABUSE;

// Clean up old counters periodically
const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [key, data] of requestCounts) {
    if (now - data.windowStart > WINDOW_MS * 2) {
      requestCounts.delete(key);
    }
  }
}, CLEANUP_INTERVAL_MS);
// Don't keep the Node.js process alive just for this housekeeping timer (helps tests exit cleanly).
cleanupInterval.unref?.();

const countInMemory = (identifier, now) => {
  let counter = requestCounts.get(identifier);
  if (!counter || now - counter.windowStart > WINDOW_MS) {
    counter = { count: 0, windowStart: now };
    requestCounts.set(identifier, counter);
  }
  counter.count++;
  return counter.count;
};

const countRequest = async (identifier, now = Date.now()) => {
  const redis = getRedisClient();
  if (!redis) return countInMemory(identifier, now);
  try {
    const key = `abuse:${identifier}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.pexpire(key, WINDOW_MS);
    return count;
  } catch {
    return countInMemory(identifier, now);
  }
};

/**
 * Check if user/IP is blocked
 */
const checkBlocked = async (req, res, next) => {
  const ip = req.ip || req.connection?.remoteAddress;
  const userId = req.user?.id;

  try {
    // Check IP block
    const ipBlock = await BlockedUser.findOne({
      identifier: ip,
      type: 'ip',
      blockedUntil: { $gt: new Date() },
    });

    if (ipBlock) {
      const minutesLeft = Math.ceil((ipBlock.blockedUntil - new Date()) / 60000);
      return res.status(429).json({
        success: false,
        message: `Access temporarily blocked due to unusual activity. Try again in ${minutesLeft} minutes.`,
        blockedUntil: ipBlock.blockedUntil,
      });
    }

    // Check user block
    if (userId) {
      const userBlock = await BlockedUser.findOne({
        identifier: userId.toString(),
        type: 'user',
        blockedUntil: { $gt: new Date() },
      });

      if (userBlock) {
        const minutesLeft = Math.ceil((userBlock.blockedUntil - new Date()) / 60000);
        return res.status(429).json({
          success: false,
          message: `Your account is temporarily restricted. Try again in ${minutesLeft} minutes.`,
          blockedUntil: userBlock.blockedUntil,
        });
      }
    }
  } catch {
    // If DB check fails, don't block the request
  }

  next();
};

/**
 * Track request rate and create violations
 */
const trackRequests = async (req, res, next) => {
  if (shouldSkipGlobalIpLimit(req)) {
    return next();
  }

  const ip = req.ip || req.connection?.remoteAddress;
  const userId = req.user?.id;
  const identifier = userId ? `user:${userId}` : `ip:${ip}`;
  const count = await countRequest(identifier);

  if (count > MAX_REQUESTS) {
    try {
      const blockIdentifier = userId ? userId.toString() : ip;
      const blockType = userId ? 'user' : 'ip';

      let block = await BlockedUser.findOne({
        identifier: blockIdentifier,
        type: blockType,
      });

      const nowDate = new Date();
      if (block && block.blockedUntil <= nowDate) {
        await BlockedUser.deleteOne({ _id: block._id });
        block = null;
      }

      if (block) {
        block.violations += 1;
      } else {
        block = new BlockedUser({
          identifier: blockIdentifier,
          type: blockType,
          violations: 1,
        });
      }

      const violationLevel = Math.min(block.violations, 5);
      const blockMinutes = BLOCK_DURATIONS[violationLevel] ?? 10080;

      if (blockMinutes > 0) {
        block.blockedUntil = new Date(Date.now() + blockMinutes * 60 * 1000);
        block.reason = `Rate limit exceeded (violation #${block.violations})`;
        await block.save();

        console.warn(`[ABUSE] Blocked ${blockType} ${blockIdentifier} for ${blockMinutes} min (violation #${block.violations})`);

        return res.status(429).json({
          success: false,
          message: `Too many requests. You are blocked for ${blockMinutes >= 60 ? Math.round(blockMinutes / 60) + ' hours' : blockMinutes + ' minutes'}.`,
          blockedUntil: block.blockedUntil,
        });
      } else {
        // First violation: just warn
        block.blockedUntil = new Date(0);
        await block.save();
        console.warn(`[ABUSE] Warning for ${blockType} ${blockIdentifier} (violation #1)`);
      }
    } catch (err) {
      console.error('[ABUSE] Error tracking violation:', err.message);
    }
  }

  next();
};

/**
 * Admin: Get blocked users list
 */
const getBlockedUsers = async (req, res) => {
  const blocked = await BlockedUser.find({
    blockedUntil: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    data: { blocked },
  });
};

/**
 * Admin: Unblock a user/IP
 */
const unblockUser = async (req, res) => {
  await BlockedUser.findByIdAndDelete(req.params.id);
  res.status(200).json({
    success: true,
    message: 'User unblocked',
  });
};

module.exports = { checkBlocked, trackRequests, getBlockedUsers, unblockUser, countRequest };
