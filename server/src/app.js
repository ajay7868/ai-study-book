const express = require('express');
const crypto = require('crypto');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const { globalLimiter } = require('./middleware/rateLimiter');
const { securityMiddleware } = require('./middleware/security');
const { checkBlocked, trackRequests } = require('./middleware/abuseProtection');
const requestLogger = require('./middleware/requestLogger');
const { generateCsrfToken, csrfProtection } = require('./middleware/csrfProtection');
const errorHandler = require('./middleware/errorHandler');
const { coverFallback } = require('./middleware/coverFallback');
const config = require('./utils/constants');

// Import routes
const authRoutes = require('./routes/authRoutes');
const bookRoutes = require('./routes/bookRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const readerRoutes = require('./routes/readerRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');
const progressRoutes = require('./routes/progressRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const bookmarkRoutes = require('./routes/bookmarkRoutes');
const noteRoutes = require('./routes/noteRoutes');
const highlightRoutes = require('./routes/highlightRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const couponRoutes = require('./routes/couponRoutes');
const referralRoutes = require('./routes/referralRoutes');
const gamificationRoutes = require('./routes/gamificationRoutes');
const sitemapRoutes = require('./routes/sitemapRoutes');
const collectionRoutes = require('./routes/collectionRoutes');
const studyGroupRoutes = require('./routes/studyGroupRoutes');
const leaderboardRoutes = require('./routes/leaderboardRoutes');
const aiRoutes = require('./routes/aiRoutes');
const doubtRoutes = require('./routes/doubtRoutes');
const vendorRoutes = require('./routes/vendorRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const preferencesRoutes = require('./routes/preferencesRoutes');
const recommendationRoutes = require('./routes/recommendationRoutes');
const challengeRoutes = require('./routes/challengeRoutes');
const socialRoutes = require('./routes/socialRoutes');
const readingListRoutes = require('./routes/readingListRoutes');
const authorQARoutes = require('./routes/authorQARoutes');
const audioRoutes = require('./routes/audioRoutes');
const promotionRoutes = require('./routes/promotionRoutes');
const universityRoutes = require('./routes/universityRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const studentUniversityRoutes = require('./routes/studentUniversityRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const revisionRoutes = require('./routes/revisionRoutes');
const loyaltyRoutes = require('./routes/loyaltyRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const forumRoutes = require('./routes/forumRoutes');
const flashcardRoutes = require('./routes/flashcardRoutes');

const app = express();

// Nginx sets X-Forwarded-*; required for express-rate-limit and accurate req.ip in production
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security middleware
// Generate CSP nonce per request for inline scripts
app.use((req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", (req, res) => `'nonce-${res.locals.cspNonce}'`, ...config.CSP.SCRIPT_SOURCES],
      styleSrc: ["'self'", "'unsafe-inline'", ...config.CSP.STYLE_SOURCES],
      imgSrc: ["'self'", "data:", "blob:", ...config.CSP.IMG_SOURCES],
      frameSrc: [...config.CSP.FRAME_SOURCES],
      connectSrc: ["'self'", ...config.CSP.CONNECT_SOURCES],
      fontSrc: ["'self'", ...config.CSP.FONT_SOURCES],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
    },
  },
  strictTransportSecurity: {
    maxAge: config.HSTS_MAX_AGE,
    includeSubDomains: true,
    preload: true,
  },
}));
const devClientOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
const prodClientOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin:
    process.env.NODE_ENV === 'production'
      ? (prodClientOrigins.length <= 1 ? (prodClientOrigins[0] || false) : prodClientOrigins)
      : devClientOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Health-Secret'],
}));

// Rate limiting (disabled in development)
if (process.env.NODE_ENV === 'production') {
  app.use(globalLimiter);
}

// Razorpay signs the raw body. Parse this path before JSON so the bytes stay intact.
app.use('/api/orders/webhook', express.raw({ type: 'application/json' }));

// Body parsing — file uploads handled by multer with separate limits
app.use(express.json({ limit: config.BODY_SIZE_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: config.BODY_SIZE_LIMIT }));

// Security: NoSQL injection + XSS sanitization
app.use(securityMiddleware);

// Abuse protection (disabled in development; optional bypass for prod testing — see DISABLE_RATE_LIMITS)
if (process.env.NODE_ENV === 'production' && !config.DISABLE_RATE_LIMITS) {
  app.use(checkBlocked);
  app.use(trackRequests);
}

// CSRF protection
app.get('/api/csrf-token', (req, res) => {
  res.json({ token: generateCsrfToken() });
});
if (process.env.NODE_ENV === 'production') {
  app.use(csrfProtection);
}

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}
app.use(requestLogger);

// Serve cover images statically (books PDFs are NOT served statically)
const uploadRoot = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, '..', 'uploads');
app.use('/uploads/covers', express.static(path.join(uploadRoot, 'covers')));
app.get('/uploads/covers/:file', coverFallback(path.join(uploadRoot, 'covers')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/reader', readerRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/bookmarks', bookmarkRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/highlights', highlightRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/referrals', referralRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/', sitemapRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/study-groups', studyGroupRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/doubts', doubtRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/preferences', preferencesRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/challenges', challengeRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/reading-lists', readingListRoutes);
app.use('/api/author-qa', authorQARoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/promotions', promotionRoutes);
app.use('/api/university', universityRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/university-access', studentUniversityRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/revision', revisionRoutes);
app.use('/api/loyalty', loyaltyRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/forum', forumRoutes);
app.use('/api/flashcards', flashcardRoutes);

// Health check — basic status (safe for public)
app.get('/api/health', async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const dbState = mongoose.connection.readyState;

    if (dbState !== 1) {
      return res.status(503).json({ success: false, message: 'Service unavailable' });
    }

    // Public response: minimal info
    const response = { success: true, message: 'OK' };

    // Detailed info only for internal/admin requests (via secret header)
    if (process.env.HEALTH_SECRET && req.headers['x-health-secret'] === process.env.HEALTH_SECRET) {
      response.database = 'connected';
      response.uptime = Math.round(process.uptime());
      response.memory = Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB';
    }

    res.json(response);
  } catch {
    res.status(500).json({ success: false, message: 'Service unavailable' });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
