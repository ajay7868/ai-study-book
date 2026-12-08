/**
 * Custom security middleware compatible with Express 5
 * (express-mongo-sanitize and hpp don't work with Express 5's read-only req.query)
 */

/**
 * Strip MongoDB operators ($ and .) from object keys recursively.
 * Prevents NoSQL injection like { "$gt": "" } in req.body.
 */
const stripMongoOperators = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(stripMongoOperators);

  const clean = {};
  for (const key of Object.keys(obj)) {
    // Replace keys starting with $ or containing .
    const safeKey = key.replace(/^\$/, '_').replace(/\./g, '_');
    if (safeKey !== key) {
      console.warn(`[SECURITY] Blocked NoSQL injection: "${key}" replaced with "${safeKey}"`);
    }
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      clean[safeKey] = stripMongoOperators(obj[key]);
    } else {
      clean[safeKey] = obj[key];
    }
  }
  return clean;
};

/**
 * Sanitize query params by checking for MongoDB operator injection.
 * Express 5 makes req.query read-only, so we validate-and-reject
 * rather than modify.
 */
const hasDangerousKeys = (obj) => {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) return true;
    if (typeof obj[key] === 'object' && obj[key] !== null && hasDangerousKeys(obj[key])) return true;
  }
  return false;
};

/**
 * Combined security middleware for Express 5.
 * - Sanitizes req.body (writable) — strips $ operators from keys
 * - Validates req.query (read-only in Express 5) — rejects if suspicious
 *
 * Body values are stored as typed. HTML escaping happens on output: React text
 * nodes on the client, escapeHtml() in emails, escapeXml() in the sitemap.
 */
const securityMiddleware = (req, res, next) => {
  // Raw webhook body must stay a Buffer so the signature matches Razorpay's bytes.
  if (Buffer.isBuffer(req.body)) {
    if (req.query && hasDangerousKeys(req.query)) {
      return res.status(400).json({ success: false, message: 'Invalid query parameters' });
    }
    return next();
  }

  // Sanitize req.body
  if (req.body && typeof req.body === 'object') {
    req.body = stripMongoOperators(req.body);
  }

  // Reject requests with MongoDB operators in query string
  if (req.query && hasDangerousKeys(req.query)) {
    const logger = require('../config/logger');
    logger.warn('Blocked suspicious query parameters', {
      ip: req.ip,
      path: req.path,
      query: JSON.stringify(req.query).substring(0, 200),
    });
    return res.status(400).json({ success: false, message: 'Invalid query parameters' });
  }

  next();
};

module.exports = { securityMiddleware };
