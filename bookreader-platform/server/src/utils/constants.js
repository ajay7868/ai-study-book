module.exports = {
  OTP_EXPIRY_MINUTES: parseInt(process.env.OTP_EXPIRY_MINUTES) || 5,
  OTP_MAX_ATTEMPTS: parseInt(process.env.OTP_MAX_ATTEMPTS) || 3,
  MAX_PDF_SIZE: parseInt(process.env.MAX_PDF_SIZE) || 52428800,
  MAX_COVER_SIZE: parseInt(process.env.MAX_COVER_SIZE) || 5242880,
  UPLOAD_DIR: process.env.UPLOAD_DIR || './uploads',
  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 12,
    MAX_LIMIT: 50,
  },
};
