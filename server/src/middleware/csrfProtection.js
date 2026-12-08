const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const logger = require('../config/logger');

/**
 * CSRF protection for JWT-based APIs.
 *
 * Since we use Bearer tokens (not cookies), traditional CSRF is less of a
 * risk. However, we add a custom header check to prevent cross-origin
 * form submissions that could exploit browser-stored tokens.
 *
 * Strategy:
 *  1. GET /api/csrf-token → returns a signed token
 *  2. All POST/PUT/DELETE requests must include X-CSRF-Token header
 *  3. Token is validated using HMAC signature (no server-side state)
 *
 * The token is time-limited (1 hour) and tied to no specific user,
 * so it can be fetched once and reused for the session.
 */

const { CSRF_TOKEN_MAX_AGE_MS } = require('../utils/constants');

const CSRF_SECRET = process.env.JWT_SECRET || 'csrf-fallback-secret';
const TOKEN_MAX_AGE = CSRF_TOKEN_MAX_AGE_MS;

const generateCsrfToken = () => {
  const timestamp = Date.now().toString(36);
  const random = crypto.randomBytes(16).toString('hex');
  const payload = `${timestamp}.${random}`;
  const signature = crypto
    .createHmac('sha256', CSRF_SECRET)
    .update(payload)
    .digest('hex')
    .substring(0, 16);
  return `${payload}.${signature}`;
};

const verifyCsrfToken = (token) => {
  if (!token || typeof token !== 'string') return false;

  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [timestamp, random, signature] = parts;
  const payload = `${timestamp}.${random}`;

  // Verify signature
  const expected = crypto
    .createHmac('sha256', CSRF_SECRET)
    .update(payload)
    .digest('hex')
    .substring(0, 16);

  try {
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      return false;
    }
  } catch {
    return false;
  }

  // Verify not expired
  const created = parseInt(timestamp, 36);
  if (Date.now() - created > TOKEN_MAX_AGE) return false;

  return true;
};

/**
 * Middleware: enforce CSRF token on state-changing requests.
 * Skip if request has Authorization Bearer header (SPA + API clients).
 * Skip for `/api/auth/*` and public vendor/teacher login-register POSTs — no JWT yet; the SPA
 * does not send X-CSRF-Token on those calls (same as auth).
 */
const csrfProtection = (req, res, next) => {
  // Only enforce on state-changing methods
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  // Skip CSRF check if the request has a valid Bearer token
  // (API clients sending Authorization header are not vulnerable to CSRF)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) return next();

  const path = (req.originalUrl || req.url || '').split('?')[0];
  if (path.startsWith('/api/auth')) return next();

  // Public vendor / teacher auth (no JWT yet) — same situation as /api/auth; SPA does not send X-CSRF-Token today.
  const csrfExemptExactPaths = new Set([
    '/api/vendor/register',
    '/api/vendor/login',
    '/api/vendor/send-otp',
    '/api/vendor/verify-otp',
    '/api/teacher/login',
    '/api/teacher/set-password',
    '/api/orders/webhook',
  ]);
  if (csrfExemptExactPaths.has(path)) return next();

  // For other cookie-based or no-auth POST requests, require CSRF token
  const csrfToken = req.headers['x-csrf-token'];
  if (!verifyCsrfToken(csrfToken)) {
    logger.warn('CSRF token validation failed', {
      ip: req.ip,
      path: req.path,
      method: req.method,
    });
    throw new ApiError(403, 'Invalid or missing CSRF token');
  }

  next();
};

module.exports = { generateCsrfToken, csrfProtection };
