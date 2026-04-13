const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

/**
 * Get encryption key from environment.
 * Must be a 64-char hex string (32 bytes).
 * Generate with: openssl rand -hex 32
 */
const getKey = () => {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || key.length !== 64) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ENCRYPTION_KEY must be a 64-char hex string in production');
    }
    // Dev fallback — NOT secure, just for local development
    return Buffer.from('0'.repeat(64), 'hex');
  }
  return Buffer.from(key, 'hex');
};

/**
 * Encrypt a plaintext string.
 * Returns: iv:encrypted:tag (all hex-encoded)
 */
const encrypt = (text) => {
  if (!text || text === '') return '';

  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${encrypted}:${tag}`;
};

/**
 * Decrypt an encrypted string.
 * Input: iv:encrypted:tag (hex-encoded)
 */
const decrypt = (encryptedText) => {
  if (!encryptedText || encryptedText === '') return '';

  // If it doesn't look encrypted (no colons), return as-is (legacy data)
  if (!encryptedText.includes(':')) return encryptedText;

  try {
    const key = getKey();
    const parts = encryptedText.split(':');
    if (parts.length !== 3) return encryptedText; // Legacy unencrypted data

    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];
    const tag = Buffer.from(parts[2], 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch {
    // If decryption fails, return original (might be legacy unencrypted data)
    return encryptedText;
  }
};

module.exports = { encrypt, decrypt };
