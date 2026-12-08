/**
 * Centralized application configuration.
 *
 * Every tunable value lives here — nothing is hardcoded in controllers,
 * middleware, or services. Values are read from environment variables
 * with sensible defaults so the app works out-of-the-box in development.
 *
 * To change any value in production, set the corresponding env var.
 */

const env = (key, fallback) => process.env[key] || fallback;
const envInt = (key, fallback) => parseInt(process.env[key]) || fallback;
const envBool = (key, fallback = false) => {
  const v = process.env[key];
  if (v === undefined || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
};

module.exports = {

  // ── Branding ──────────────────────────────────────────────
  APP_NAME: env('APP_NAME', 'StudyPathShala'),
  APP_DOMAIN: env('APP_DOMAIN', 'studypathshala.com'),

  // ── File Uploads ──────────────────────────────────────────
  UPLOAD_DIR: env('UPLOAD_DIR', './uploads'),
  MAX_PDF_SIZE: envInt('MAX_PDF_SIZE', 52428800),       // 50MB
  MAX_COVER_SIZE: envInt('MAX_COVER_SIZE', 5242880),    // 5MB
  // Optional object storage (S3/S3-compatible). When disabled, local disk is used.
  STORAGE_PROVIDER: env('STORAGE_PROVIDER', 'local'),   // local | s3
  STORAGE_BUCKET: env('STORAGE_BUCKET', ''),
  STORAGE_REGION: env('STORAGE_REGION', 'us-east-1'),
  STORAGE_ENDPOINT: env('STORAGE_ENDPOINT', ''),        // For S3-compatible providers
  STORAGE_FORCE_PATH_STYLE: envBool('STORAGE_FORCE_PATH_STYLE', false),
  STORAGE_ACCESS_KEY_ID: env('STORAGE_ACCESS_KEY_ID', ''),
  STORAGE_SECRET_ACCESS_KEY: env('STORAGE_SECRET_ACCESS_KEY', ''),
  STORAGE_CDN_BASE_URL: env('STORAGE_CDN_BASE_URL', ''), // Optional CDN origin for signed/public URLs
  STORAGE_SIGNED_URL_TTL_SEC: envInt('STORAGE_SIGNED_URL_TTL_SEC', 300),

  // ── EPUB / TXT → PDF conversion at upload ─────────────────
  BOOK_CONVERT: {
    TIMEOUT_MS: envInt('BOOK_CONVERT_TIMEOUT_MS', 180000),
    MAX_PAGES: envInt('BOOK_CONVERT_MAX_PAGES', 5000),
    // Extra TTF/OTF fallback fonts (comma separated) for scripts the bundled Noto fonts lack.
    FONT_PATHS: env('BOOK_FONT_PATHS', '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean),
  },

  // ── OTP ───────────────────────────────────────────────────
  OTP_EXPIRY_MINUTES: envInt('OTP_EXPIRY_MINUTES', 5),
  OTP_MAX_ATTEMPTS: envInt('OTP_MAX_ATTEMPTS', 3),
  OTP_LENGTH: envInt('OTP_LENGTH', 6),

  // ── Pagination ────────────────────────────────────────────
  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: envInt('PAGINATION_DEFAULT_LIMIT', 12),
    MAX_LIMIT: envInt('PAGINATION_MAX_LIMIT', 50),
  },

  // ── Security ──────────────────────────────────────────────
  BCRYPT_ROUNDS: envInt('BCRYPT_ROUNDS', 12),
  BCRYPT_OTP_ROUNDS: envInt('BCRYPT_OTP_ROUNDS', 10),
  CSRF_TOKEN_MAX_AGE_MS: envInt('CSRF_TOKEN_MAX_AGE_MS', 60 * 60 * 1000),  // 1 hour
  BODY_SIZE_LIMIT: env('BODY_SIZE_LIMIT', '100kb'),
  /** When true: no express-rate-limit or abuse middleware blocks (production load-testing only). */
  DISABLE_RATE_LIMITS: envBool('DISABLE_RATE_LIMITS', false),
  /** When true: all AI endpoints allowed for every user; no daily quota or tier feature gating (testing only). */
  DISABLE_AI_QUOTA: envBool('DISABLE_AI_QUOTA', false),

  // ── Rate Limiting ─────────────────────────────────────────
  RATE_LIMIT: {
    OTP:       { windowMs: envInt('RATE_LIMIT_OTP_WINDOW_MS', 15 * 60 * 1000),     max: envInt('RATE_LIMIT_OTP_MAX', 5) },
    AUTH:      { windowMs: envInt('RATE_LIMIT_AUTH_WINDOW_MS', 15 * 60 * 1000),     max: envInt('RATE_LIMIT_AUTH_MAX', 10) },
    GLOBAL:    { windowMs: envInt('RATE_LIMIT_GLOBAL_WINDOW_MS', 60 * 1000),        max: envInt('RATE_LIMIT_GLOBAL_MAX', 100) },
    WRITE:     { windowMs: envInt('RATE_LIMIT_WRITE_WINDOW_MS', 10 * 60 * 1000),    max: envInt('RATE_LIMIT_WRITE_MAX', 30) },
    EXPENSIVE: { windowMs: envInt('RATE_LIMIT_EXPENSIVE_WINDOW_MS', 60 * 60 * 1000), max: envInt('RATE_LIMIT_EXPENSIVE_MAX', 10) },
    STREAM:    { windowMs: envInt('RATE_LIMIT_STREAM_WINDOW_MS', 60 * 1000),        max: envInt('RATE_LIMIT_STREAM_MAX', 20) },
    AI:        { windowMs: envInt('RATE_LIMIT_AI_WINDOW_MS', 10 * 60 * 1000),       max: envInt('RATE_LIMIT_AI_MAX', 20) },
    READER:    { windowMs: envInt('RATE_LIMIT_READER_WINDOW_MS', 60 * 1000),        max: envInt('RATE_LIMIT_READER_MAX', 90) },
  },

  // ── Abuse Protection ──────────────────────────────────────
  ABUSE: {
    WINDOW_MS: envInt('ABUSE_WINDOW_MS', 60 * 1000),
    MAX_REQUESTS: envInt('ABUSE_MAX_REQUESTS', 120),
    CLEANUP_INTERVAL_MS: envInt('ABUSE_CLEANUP_INTERVAL_MS', 5 * 60 * 1000),
    // Block durations in minutes: violation level → duration
    BLOCK_DURATIONS: { 1: 0, 2: 15, 3: 60, 4: 1440, 5: 10080 },
  },

  // ── Business Logic ────────────────────────────────────────
  DEFAULT_CURRENCY: env('DEFAULT_CURRENCY', 'INR'),
  DEFAULT_COMMISSION_RATE: envInt('DEFAULT_COMMISSION_RATE', 30),  // percent
  INVITE_TOKEN_EXPIRES_HOURS: envInt('INVITE_TOKEN_EXPIRES_HOURS', 24),

  // ── AI ────────────────────────────────────────────────────
  AI: {
    INPUT_MAX_LENGTH: envInt('AI_INPUT_MAX_LENGTH', 2000),
    ANSWER_MAX_WORDS: envInt('AI_ANSWER_MAX_WORDS', 300),
    QUIZ_COUNT: envInt('AI_QUIZ_COUNT', 5),
    FLASHCARD_COUNT: envInt('AI_FLASHCARD_COUNT', 5),
    EXPLAIN_MAX_WORDS: envInt('AI_EXPLAIN_MAX_WORDS', 200),

    // Daily quota per tier (FREEMIUM MODEL)
    QUOTA: {
      FREE: envInt('AI_QUOTA_FREE', 3),                // Free users: 3 req/day
      SUBSCRIBED: envInt('AI_QUOTA_SUBSCRIBED', 50),   // Subscribed: 50 req/day
      PREMIUM_AI: envInt('AI_QUOTA_PREMIUM', 200),     // Premium AI add-on: 200 req/day
    },

    // Features available per tier (FREEMIUM MODEL)
    TIER_FEATURES: {
      FREE: ['ask', 'summarize', 'explain'],                                           // Basic features only
      SUBSCRIBED: ['ask', 'summarize', 'explain', 'define', 'quiz', 'flashcards', 'translate'],  // All features
      PREMIUM_AI: ['ask', 'summarize', 'explain', 'define', 'quiz', 'flashcards', 'translate'],  // All features + priority
    },
  },

  // ── PDF Rendering ─────────────────────────────────────────
  // Modest bitmap size so one small server can render a page without OOM.
  PDF_RENDER_SCALE: (() => {
    const raw = parseFloat(process.env.PDF_RENDER_SCALE);
    const value = Number.isFinite(raw) && raw > 0 ? raw : 2;
    return Math.min(Math.max(value, 1), 2);
  })(),
  PDF_RENDER_MAX_EFFECTIVE_SCALE: (() => {
    const raw = parseFloat(process.env.PDF_RENDER_MAX_EFFECTIVE_SCALE);
    const value = Number.isFinite(raw) && raw > 0 ? raw : 2;
    return Math.min(Math.max(value, 1), 2);
  })(),
  // Client dpr is ignored above 1. Keep in sync with client `READER_DPR_MAX`.
  PDF_RENDER_QUERY_DPR_MAX: 1,
  PDF_RENDER_CONCURRENCY: 2,
  // Output format and quality tunables for server-side fallback page derivatives.
  PDF_RENDER_DEFAULT_FORMAT: env('PDF_RENDER_DEFAULT_FORMAT', 'webp'), // png | webp | jpeg
  PDF_RENDER_WEBP_QUALITY: envInt('PDF_RENDER_WEBP_QUALITY', 88),
  PDF_RENDER_JPEG_QUALITY: envInt('PDF_RENDER_JPEG_QUALITY', 88),
  PDF_RENDER_RESPONSE_CACHE_MAX_AGE_SEC: envInt('PDF_RENDER_RESPONSE_CACHE_MAX_AGE_SEC', 300),
  PDF_RENDER_INDEX_ON_UPLOAD: envBool('PDF_RENDER_INDEX_ON_UPLOAD', true),
  PDF_TEXT_SEARCH_MAX_RESULTS: envInt('PDF_TEXT_SEARCH_MAX_RESULTS', 25),

  // ── Logging ───────────────────────────────────────────────
  LOG: {
    SERVICE_NAME: env('LOG_SERVICE_NAME', 'studywithpathshala'),
    DIR: env('LOG_DIR', './logs'),
    ERROR_MAX_SIZE: envInt('LOG_ERROR_MAX_SIZE', 10 * 1024 * 1024),
    ERROR_MAX_FILES: envInt('LOG_ERROR_MAX_FILES', 5),
    COMBINED_MAX_SIZE: envInt('LOG_COMBINED_MAX_SIZE', 10 * 1024 * 1024),
    COMBINED_MAX_FILES: envInt('LOG_COMBINED_MAX_FILES', 10),
    ACCESS_MAX_SIZE: envInt('LOG_ACCESS_MAX_SIZE', 20 * 1024 * 1024),
    ACCESS_MAX_FILES: envInt('LOG_ACCESS_MAX_FILES', 5),
  },

  // ── CSP Allowed Domains ───────────────────────────────────
  CSP: {
    SCRIPT_SOURCES: [
      'https://checkout.razorpay.com',
      'https://pagead2.googlesyndication.com',
      'https://adservice.google.com',
      'https://www.googletagmanager.com',
    ],
    STYLE_SOURCES: ['https://fonts.googleapis.com'],
    IMG_SOURCES: ['https://pagead2.googlesyndication.com', 'https://*.googleusercontent.com'],
    FRAME_SOURCES: [
      'https://checkout.razorpay.com',
      'https://pagead2.googlesyndication.com',
      'https://googleads.g.doubleclick.net',
      'https://tpc.googlesyndication.com',
    ],
    CONNECT_SOURCES: ['https://api.razorpay.com', 'https://pagead2.googlesyndication.com'],
    FONT_SOURCES: ['https://fonts.gstatic.com', 'https://cdn.jsdelivr.net'],
  },

  // ── HSTS ──────────────────────────────────────────────────
  HSTS_MAX_AGE: envInt('HSTS_MAX_AGE', 31536000),  // 1 year
};
