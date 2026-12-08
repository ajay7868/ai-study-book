const ApiError = require('../utils/ApiError');
const logger = require('../config/logger');

const isTransientAiProviderError = (err) => {
  if (err?.isNotConfigured) return false;
  if (err instanceof ApiError && !err.isAiTransient) return false;
  if (err?.isAiTransient) return true;
  const message = String(err?.message || '').toLowerCase();
  if (message.includes('daily ai limit reached')) return false;

  const statusCode = err?.statusCode || err?.status || err?.response?.status;
  if ([429, 502, 503, 504].includes(statusCode)) return true;

  return [
    'googlegenerativeai error',
    'service unavailable',
    'high demand',
    'temporarily unavailable',
    'resource exhausted',
    'rate limit',
    'timeout',
    'timed out',
    'socket hang up',
    'econnreset',
    'etimedout',
    'eai_again',
    'enotfound',
  ].some((snippet) => message.includes(snippet));
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = err.errors || [];

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation Error';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyValue)[0];
    message = `Duplicate value for '${field}'. This ${field} already exists.`;
  }

  // Multer file upload error
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File too large';
    } else {
      message = err.message;
    }
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  if (isTransientAiProviderError(err)) {
    statusCode = 503;
    message = 'AI service is temporarily busy. Please try again in a moment.';
    if (!res.headersSent) {
      res.setHeader('Retry-After', '3');
    }
  }

  // Log errors
  if (statusCode >= 500) {
    logger.error(message, { statusCode, path: req.path, method: req.method, stack: err.stack });
  } else {
    logger.warn(message, { statusCode, path: req.path, method: req.method });
  }

  const isProd = process.env.NODE_ENV === 'production';

  res.status(statusCode).json({
    success: false,
    message: isProd && statusCode >= 500 ? 'Internal Server Error' : message,
    errors: errors.length > 0 ? errors : undefined,
    ...(isProd ? {} : { stack: err.stack }),
  });
};

module.exports = errorHandler;
