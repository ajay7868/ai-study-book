/**
 * Rate-limit store selection: Redis when REDIS_URL is set (shared across API
 * processes), in-memory otherwise. ioredis-mock has no SCRIPT LOAD / EVALSHA,
 * which rate-limit-redis needs, so the mock adds them on top of EVAL.
 */
const express = require('express');
const request = require('supertest');

jest.mock('ioredis', () => {
  const crypto = require('crypto');
  const RedisMock = require('ioredis-mock');
  const scripts = new Map();
  return class RedisWithScripts extends RedisMock {
    async call(command, ...args) {
      const cmd = String(command).toUpperCase();
      if (cmd === 'SCRIPT' && String(args[0]).toUpperCase() === 'LOAD') {
        const sha = crypto.createHash('sha1').update(args[1]).digest('hex');
        scripts.set(sha, args[1]);
        return sha;
      }
      if (cmd === 'EVALSHA') {
        const script = scripts.get(args[0]);
        if (!script) throw new Error('NOSCRIPT No matching script');
        return this.eval(script, ...args.slice(1));
      }
      return this[cmd.toLowerCase()](...args);
    }
  };
});

const ENV_KEYS = ['REDIS_URL', 'DISABLE_RATE_LIMITS', 'NODE_ENV'];
const savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

const loadFresh = (env) => {
  jest.resetModules();
  Object.assign(process.env, { DISABLE_RATE_LIMITS: 'false', NODE_ENV: 'test' }, env);
  if (env.REDIS_URL === undefined) delete process.env.REDIS_URL;
  return {
    rateLimiter: require('../src/middleware/rateLimiter'),
    abuse: require('../src/middleware/abuseProtection'),
    redisConfig: require('../src/config/redis'),
  };
};

const appWithLimiter = (limiter) => {
  const app = express();
  app.set('trust proxy', 1);
  app.get('/hit', limiter, (req, res) => res.json({ ok: true }));
  return app;
};

afterEach(async () => {
  try {
    await require('../src/config/redis').closeRedis();
  } catch {
    // module registry may have been reset
  }
});

afterAll(() => {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe('rate-limit store selection', () => {
  it('uses in-memory stores when REDIS_URL is not set', () => {
    const { rateLimiter, redisConfig } = loadFresh({ REDIS_URL: undefined });
    expect(rateLimiter.rateLimitStoreKind).toBe('memory');
    expect(redisConfig.getRedisClient()).toBeNull();
    expect(rateLimiter.createRateLimitStore('auth')).toBeUndefined();
  });

  it('warns at startup in production without REDIS_URL', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      loadFresh({ REDIS_URL: undefined, NODE_ENV: 'production' });
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/REDIS_URL not set/));
    } finally {
      warn.mockRestore();
    }
  });

  it('uses Redis stores when REDIS_URL is set and keys limits by limiter name', async () => {
    const { rateLimiter, redisConfig } = loadFresh({ REDIS_URL: 'redis://127.0.0.1:6379' });
    expect(rateLimiter.rateLimitStoreKind).toBe('redis');

    const res = await request(appWithLimiter(rateLimiter.authLimiter)).get('/hit').set('X-Forwarded-For', '203.0.113.7');
    expect(res.statusCode).toBe(200);
    expect(res.headers['ratelimit-remaining']).toBeDefined();

    const keys = await redisConfig.getRedisClient().keys('rl:auth:*');
    expect(keys.length).toBe(1);
    expect(keys[0]).toContain('203.0.113.7');
  });

  it('shares one limit across two API processes through Redis', async () => {
    const { rateLimiter } = loadFresh({ REDIS_URL: 'redis://127.0.0.1:6379' });
    const rateLimit = require('express-rate-limit');
    const Redis = require('ioredis');
    const processLimiter = () => rateLimit({
      windowMs: 60000,
      max: 2,
      standardHeaders: true,
      legacyHeaders: false,
      store: rateLimiter.createRateLimitStore('shared-test', new Redis()),
    });
    const instanceA = appWithLimiter(processLimiter());
    const instanceB = appWithLimiter(processLimiter());
    const ip = '198.51.100.20';

    expect((await request(instanceA).get('/hit').set('X-Forwarded-For', ip)).statusCode).toBe(200);
    expect((await request(instanceB).get('/hit').set('X-Forwarded-For', ip)).statusCode).toBe(200);
    expect((await request(instanceA).get('/hit').set('X-Forwarded-For', ip)).statusCode).toBe(429);
    expect((await request(instanceB).get('/hit').set('X-Forwarded-For', ip)).statusCode).toBe(429);
    expect((await request(instanceB).get('/hit').set('X-Forwarded-For', '198.51.100.21')).statusCode).toBe(200);
  });

  it('fails open when Redis commands error', async () => {
    const { rateLimiter } = loadFresh({ REDIS_URL: 'redis://127.0.0.1:6379' });
    const rateLimit = require('express-rate-limit');
    const broken = { call: () => Promise.reject(new Error('ECONNREFUSED')) };
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const limiter = rateLimit({
        windowMs: 60000,
        max: 1,
        passOnStoreError: true,
        validate: false,
        store: rateLimiter.createRateLimitStore('broken', broken),
      });
      const app = appWithLimiter(limiter);
      expect((await request(app).get('/hit')).statusCode).toBe(200);
      expect((await request(app).get('/hit')).statusCode).toBe(200);
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe('multi-instance startup checks', () => {
  const { scalingIssues, configuredInstances } = jest.requireActual('../src/config/env');

  it('has nothing to report for a single instance', () => {
    expect(configuredInstances({})).toBe(1);
    expect(scalingIssues({ PM2_INSTANCES: '1' })).toEqual([]);
  });

  it('requires REDIS_URL and S3 storage for more than one instance', () => {
    const issues = scalingIssues({ PM2_INSTANCES: '4', STORAGE_PROVIDER: 'local' });
    expect(issues).toHaveLength(2);
    expect(issues[0]).toMatch(/REDIS_URL/);
    expect(issues[1]).toMatch(/STORAGE_PROVIDER=s3/);
    expect(scalingIssues({ instances: '2', REDIS_URL: 'redis://r:6379', STORAGE_PROVIDER: 's3' })).toHaveLength(1);
    expect(scalingIssues({
      PM2_INSTANCES: 'max', REDIS_URL: 'redis://r:6379', STORAGE_PROVIDER: 's3', STORAGE_BUCKET: 'b',
    })).toEqual([]);
  });
});

describe('abuse counter (countRequest)', () => {
  it('counts per process in memory without Redis', async () => {
    const { abuse } = loadFresh({ REDIS_URL: undefined });
    expect(await abuse.countRequest('user:mem')).toBe(1);
    expect(await abuse.countRequest('user:mem')).toBe(2);
  });

  it('counts in Redis with a window expiry when REDIS_URL is set', async () => {
    const { abuse, redisConfig } = loadFresh({ REDIS_URL: 'redis://127.0.0.1:6379' });
    expect(await abuse.countRequest('user:shared')).toBe(1);
    expect(await abuse.countRequest('user:shared')).toBe(2);
    const redis = redisConfig.getRedisClient();
    expect(await redis.get('abuse:user:shared')).toBe('2');
    expect(await redis.pttl('abuse:user:shared')).toBeGreaterThan(0);
  });
});
