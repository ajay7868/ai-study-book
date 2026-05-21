/**
 * Environment variable validation
 *
 * Required  — server will NOT start without these in production
 * Critical  — server starts but major features are broken
 * Optional  — graceful degradation with console warnings
 */

const { getProductionMongoUriIssues } = require('../utils/validateMongoUri');

const required = ['MONGODB_URI', 'JWT_SECRET'];

const critical = [
  { key: 'TWILIO_ACCOUNT_SID', feature: 'SMS / OTP login' },
  { key: 'TWILIO_AUTH_TOKEN', feature: 'SMS / OTP login' },
  { key: 'TWILIO_PHONE_NUMBER', feature: 'SMS / OTP login' },
  { key: 'RAZORPAY_KEY_ID', feature: 'Payments' },
  { key: 'RAZORPAY_KEY_SECRET', feature: 'Payments' },
  { key: 'SMTP_HOST', feature: 'Email (purchase receipts, teacher invites)' },
  { key: 'SMTP_USER', feature: 'Email' },
  { key: 'SMTP_PASS', feature: 'Email' },
];

const optional = [
  { key: 'GEMINI_API_KEY', feature: 'AI study tools' },
  { key: 'GEMINI_MODEL', feature: 'AI model selection' },
];

/** Values that must never ship in production (copied from .env.example by mistake). */
const FORBIDDEN_JWT_SECRETS = new Set([
  'dev_jwt_secret_change_me',
  'dev_local_jwt_secret_do_not_use_in_production_1234567890',
]);

const jwtSecretProdIssue = (secret) => {
  if (!secret || !String(secret).trim()) return 'JWT_SECRET is empty';
  const s = String(secret).trim();
  if (FORBIDDEN_JWT_SECRETS.has(s)) return 'JWT_SECRET matches a dev template from .env.example';
  if (/^CHANGE_ME/i.test(s)) return 'JWT_SECRET is still a CHANGE_ME placeholder';
  if (s.length < 32) return 'JWT_SECRET is too short (use at least 32 characters, e.g. openssl rand -hex 64)';
  return null;
};

const validateEnv = () => {
  const isProd = process.env.NODE_ENV === 'production';

  // ── Required ──────────────────────────────────────────────
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    if (isProd) {
      console.error(`[ENV] FATAL — Missing required variables: ${missing.join(', ')}`);
      process.exit(1);
    }
    console.warn(`[ENV] Missing required variables: ${missing.join(', ')}`);
    if (!process.env.JWT_SECRET) {
      process.env.JWT_SECRET = 'dev_jwt_secret_change_me';
      console.warn('[ENV] JWT_SECRET not set. Using dev default (do not use in production).');
    }
    if (!process.env.MONGODB_URI && process.env.ALLOW_INMEMORY_DB !== 'true') {
      console.warn('[ENV] MONGODB_URI not set. Startup will fail unless ALLOW_INMEMORY_DB=true.');
    }
  }

  // ── Critical (required in prod, warn in dev) ──────────────
  const missingCritical = critical.filter(
    ({ key }) => !process.env[key] || process.env[key].startsWith('your_')
  );
  if (missingCritical.length > 0) {
    const list = missingCritical.map((c) => `${c.key} (${c.feature})`).join(', ');
    if (isProd) {
      console.warn(`[ENV] Missing optional integrations (server will start; features degraded): ${list}`);
      // Don't exit — Twilio/Razorpay/SMTP can be added later
    } else {
      console.warn(`[ENV] Optional services not configured (dev mode): ${list}`);
    }
  }

  // ── Optional ──────────────────────────────────────────────
  const missingOptional = optional.filter(({ key }) => !process.env[key]);
  if (missingOptional.length > 0) {
    console.warn(
      `[ENV] Optional: ${missingOptional.map((o) => `${o.key} (${o.feature})`).join(', ')} — features disabled`
    );
  }

  // ── Sanity checks ─────────────────────────────────────────
  const jwtIssue = isProd ? jwtSecretProdIssue(process.env.JWT_SECRET) : null;
  if (jwtIssue) {
    console.error(`[ENV] FATAL — ${jwtIssue}.`);
    console.error('  On the server: run `openssl rand -hex 64`, put the output in server/.env as JWT_SECRET=..., then `pm2 restart studywithpathshala-api`.');
    process.exit(1);
  }

  if (isProd && process.env.MONGODB_URI) {
    const mongoIssues = getProductionMongoUriIssues(process.env.MONGODB_URI);
    if (mongoIssues.length > 0) {
      console.error('[ENV] FATAL — MONGODB_URI failed production validation:');
      mongoIssues.forEach((msg) => console.error(`  - ${msg}`));
      process.exit(1);
    }
  }

  if (isProd && !process.env.CLIENT_URL) {
    console.warn('[ENV] CLIENT_URL not set — CORS will use default. Set it to your frontend domain.');
  }
  if (isProd && process.env.CLIENT_URL && !/^https:\/\//i.test(process.env.CLIENT_URL)) {
    console.warn('[ENV] CLIENT_URL should use https:// in production.');
  }

  if (isProd && String(process.env.OTP_MODE || '').toLowerCase() !== 'random') {
    console.warn('[ENV] OTP_MODE is not set to random — OTP may remain predictable for production.');
  }

  if (isProd && !process.env.HEALTH_SECRET) {
    console.warn('[ENV] HEALTH_SECRET not configured — detailed health checks cannot be safely gated.');
  }

  if (isProd && ['1', 'true', 'yes', 'on'].includes(String(process.env.DISABLE_RATE_LIMITS || '').toLowerCase())) {
    console.warn(
      '[ENV] DISABLE_RATE_LIMITS is enabled — all express-rate-limit middleware and abuse DB checks are bypassed. Turn it off before public production.'
    );
  }

  if (isProd && ['1', 'true', 'yes', 'on'].includes(String(process.env.DISABLE_AI_QUOTA || '').toLowerCase())) {
    console.warn(
      '[ENV] DISABLE_AI_QUOTA is enabled — every user has all AI features with no daily usage cap. Turn it off before public production.'
    );
  }
};

module.exports = validateEnv;
