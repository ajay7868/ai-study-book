const bcrypt = require('bcryptjs');
const { escapeHtml } = require('./html');

/**
 * Passwords set while the request middleware HTML-escaped every body string were
 * hashed in their escaped form ("a&b" was hashed as "a&amp;b"). Accept that form too
 * so those accounts can still log in; new and changed passwords are hashed as typed.
 */
const comparePasswordWithLegacy = async (candidate, hash) => {
  if (typeof candidate !== 'string' || !hash) return false;
  if (await bcrypt.compare(candidate, hash)) return true;
  const legacy = escapeHtml(candidate);
  if (legacy === candidate) return false;
  return bcrypt.compare(legacy, hash);
};

module.exports = { comparePasswordWithLegacy };
