/**
 * Production checks for MONGODB_URI (Atlas / remote cluster only).
 * @param {string} uri
 * @returns {string[]} Human-readable issues; empty array if valid.
 */
const getProductionMongoUriIssues = (uri) => {
  if (typeof uri !== 'string') {
    return ['MONGODB_URI must be a string'];
  }

  const trimmed = uri.trim();
  if (!trimmed) {
    return ['MONGODB_URI is empty'];
  }

  const lower = trimmed.toLowerCase();

  if (!lower.startsWith('mongodb://') && !lower.startsWith('mongodb+srv://')) {
    return ['MONGODB_URI must start with mongodb:// or mongodb+srv://'];
  }

  if (lower.includes('localhost') || lower.includes('127.0.0.1')) {
    return ['MONGODB_URI must not use localhost or 127.0.0.1 in production'];
  }

  if (trimmed.includes('<') || trimmed.includes('>')) {
    return [
      'MONGODB_URI contains "<" or ">" — remove template placeholders (e.g. replace <ENCODED_DB_PASSWORD> with the URL-encoded password)',
    ];
  }

  if (/CHANGE_ME/i.test(trimmed)) {
    return ['MONGODB_URI still contains CHANGE_ME placeholder text'];
  }

  if (!lower.startsWith('mongodb+srv://')) {
    return [
      'MONGODB_URI in production must use mongodb+srv:// (MongoDB Atlas connection string).',
    ];
  }

  return [];
};

module.exports = { getProductionMongoUriIssues };
