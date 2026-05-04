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
      console.error(`[ENV] WARNING — Missing critical variables in production: ${list}`);
      // Don't exit — let the server start, but features will be degraded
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
  if (isProd && process.env.JWT_SECRET === 'dev_jwt_secret_change_me') {
    console.error('[ENV] FATAL — JWT_SECRET is using the dev default in production!');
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
};

module.exports = validateEnv;
