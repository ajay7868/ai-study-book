const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const { globalLimiter } = require('./middleware/rateLimiter');
const { securityMiddleware } = require('./middleware/security');
const { checkBlocked, trackRequests } = require('./middleware/abuseProtection');
const errorHandler = require('./middleware/errorHandler');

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

const app = express();

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://checkout.razorpay.com",
        "https://pagead2.googlesyndication.com",
        "https://adservice.google.com",
        "https://www.googletagmanager.com",
      ],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "blob:", "https://pagead2.googlesyndication.com", "https://*.googleusercontent.com"],
      frameSrc: [
        "https://checkout.razorpay.com",
        "https://pagead2.googlesyndication.com",
        "https://googleads.g.doubleclick.net",
        "https://tpc.googlesyndication.com",
      ],
      connectSrc: ["'self'", "https://api.razorpay.com", "https://pagead2.googlesyndication.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net"],
      objectSrc: ["'none'"],
    },
  },
}));
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? process.env.CLIENT_URL
    : 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Rate limiting (disabled in development)
if (process.env.NODE_ENV === 'production') {
  app.use(globalLimiter);
}

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Security: NoSQL injection + XSS sanitization
app.use(securityMiddleware);

// Abuse protection (disabled in development)
if (process.env.NODE_ENV === 'production') {
  app.use(checkBlocked);
  app.use(trackRequests);
}

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Serve cover images statically (books PDFs are NOT served statically)
app.use('/uploads/covers', express.static(path.join(__dirname, '..', 'uploads', 'covers')));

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

// Health check — verifies DB connection
app.get('/api/health', async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const dbState = mongoose.connection.readyState;
    const dbStatus = dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';

    if (dbState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database not connected',
        database: dbStatus,
        uptime: process.uptime(),
      });
    }

    res.json({
      success: true,
      message: 'Server is running',
      database: dbStatus,
      uptime: Math.round(process.uptime()),
      memory: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB',
    });
  } catch {
    res.status(500).json({ success: false, message: 'Health check failed' });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
