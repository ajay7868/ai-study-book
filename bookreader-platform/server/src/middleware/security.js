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
 * XSS sanitizer - escapes HTML entities in strings
 */
const sanitizeString = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
};

const sanitizeValues = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeValues);

  const clean = {};
  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === 'string') {
      clean[key] = sanitizeString(obj[key]);
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      clean[key] = sanitizeValues(obj[key]);
    } else {
      clean[key] = obj[key];
    }
  }
  return clean;
};

/**
 * Combined security middleware for Express 5.
 * Only sanitizes req.body (which is writable).
 * req.query and req.params are read-only in Express 5 but are
 * already parsed safely by Express — they don't contain $ operators
 * from URL query strings.
 */
const securityMiddleware = (req, res, next) => {
  // Sanitize req.body (the only writable and dangerous input)
  if (req.body && typeof req.body === 'object') {
    req.body = stripMongoOperators(req.body);
    req.body = sanitizeValues(req.body);
  }
  next();
};

module.exports = { securityMiddleware };
