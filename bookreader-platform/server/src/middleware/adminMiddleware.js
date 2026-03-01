const ApiError = require('../utils/ApiError');

const adminMiddleware = (req, res, next) => {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'superadmin')) {
    throw new ApiError(403, 'Access denied. Admin privileges required.');
  }
  next();
};

module.exports = { adminMiddleware };
