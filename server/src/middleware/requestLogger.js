const logger = require('../config/logger');

/**
 * HTTP request logger middleware
 * Logs every request with timing, status, and user context
 */
const requestLogger = (req, res, next) => {
  const start = Date.now();

  // Capture response finish
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent'),
    };

    // Add user context if authenticated
    if (req.user) {
      logData.userId = req.user.id;
      logData.role = req.user.role;
    }

    // Add content length if present
    const contentLength = res.get('content-length');
    if (contentLength) logData.contentLength = contentLength;

    // Log level based on status code
    if (res.statusCode >= 500) {
      logger.error('Request failed', logData);
    } else if (res.statusCode >= 400) {
      logger.warn('Request error', logData);
    } else if (duration > 5000) {
      logger.warn('Slow request', logData);
    } else {
      logger.http('Request completed', logData);
    }
  });

  next();
};

module.exports = requestLogger;
