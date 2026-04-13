const BlockedUser = require('../models/BlockedUser');
const ApiError = require('../utils/ApiError');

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
 */

// In-memory request counters (reset periodically)
const requestCounts = new Map();
const WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS_PER_MINUTE = 60; // Normal usage: ~60 requests/min
const READER_MAX_PER_MINUTE = 30; // Reader page fetches: ~30/min max

// Block durations by violation count (in minutes)
const BLOCK_DURATIONS = {
  1: 0,        // Warning only
  2: 15,       // 15 minutes
  3: 60,       // 1 hour
  4: 1440,     // 24 hours
  5: 10080,    // 7 days
};

// Clean up old counters every 5 minutes
const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [key, data] of requestCounts) {
    if (now - data.windowStart > WINDOW_MS * 2) {
      requestCounts.delete(key);
    }
  }
}, 5 * 60 * 1000);
// Don't keep the Node.js process alive just for this housekeeping timer (helps tests exit cleanly).
cleanupInterval.unref?.();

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
  const ip = req.ip || req.connection?.remoteAddress;
  const userId = req.user?.id;
  const identifier = userId ? `user:${userId}` : `ip:${ip}`;
  const now = Date.now();

  // Get or create counter
  let counter = requestCounts.get(identifier);
  if (!counter || now - counter.windowStart > WINDOW_MS) {
    counter = { count: 0, windowStart: now };
    requestCounts.set(identifier, counter);
  }
  counter.count++;

  // Determine limit based on route
  const isReaderRoute = req.path.includes('/reader/') || req.path.includes('/page/');
  const limit = isReaderRoute ? READER_MAX_PER_MINUTE : MAX_REQUESTS_PER_MINUTE;

  // Check if over limit
  if (counter.count > limit) {
    try {
      const blockIdentifier = userId ? userId.toString() : ip;
      const blockType = userId ? 'user' : 'ip';

      // Find or create block record
      let block = await BlockedUser.findOne({
        identifier: blockIdentifier,
        type: blockType,
      });

      if (block) {
        block.violations += 1;
      } else {
        block = new BlockedUser({
          identifier: blockIdentifier,
          type: blockType,
          violations: 1,
        });
      }

      // Calculate block duration
      const violationLevel = Math.min(block.violations, 5);
      const blockMinutes = BLOCK_DURATIONS[violationLevel] || 10080;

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

module.exports = { checkBlocked, trackRequests, getBlockedUsers, unblockUser };
