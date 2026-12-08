/**
 * Optional shared Redis connection. When REDIS_URL is unset every caller gets
 * null and falls back to per-process memory, which is only correct with one
 * API process.
 */
let client = null;
let lastErrorLogAt = 0;

const isRedisConfigured = () => !!String(process.env.REDIS_URL || '').trim();

function getRedisClient() {
  if (!isRedisConfigured()) return null;
  if (client) return client;

  const Redis = require('ioredis');
  client = new Redis(process.env.REDIS_URL, {
    // Fail commands fast so rate limiters fail open instead of hanging requests.
    maxRetriesPerRequest: 2,
    connectTimeout: 5000,
    enableOfflineQueue: true,
  });
  client.on('error', (err) => {
    const now = Date.now();
    if (now - lastErrorLogAt < 30000) return;
    lastErrorLogAt = now;
    console.error(`[redis] ${err.message}`);
  });
  return client;
}

/**
 * Send a raw command. ioredis exposes `call`; test doubles may only expose
 * named methods.
 */
function sendRedisCommand(redis, command, ...args) {
  if (typeof redis.call === 'function') return redis.call(command, ...args);
  const fn = redis[String(command).toLowerCase()];
  if (typeof fn !== 'function') throw new Error(`Unsupported redis command: ${command}`);
  return fn.apply(redis, args);
}

async function closeRedis() {
  if (!client) return;
  const c = client;
  client = null;
  try {
    await c.quit();
  } catch {
    c.disconnect();
  }
}

module.exports = { isRedisConfigured, getRedisClient, sendRedisCommand, closeRedis };
