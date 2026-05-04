const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Admin = require('../models/Admin');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const authMiddleware = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Access denied. No token provided.');
  }

  const token = authHeader.split(' ')[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  if (decoded.role === 'admin' || decoded.role === 'superadmin') {
    const admin = await Admin.findById(decoded.id);
    if (!admin) {
      throw new ApiError(401, 'Admin not found. Token is invalid.');
    }
    if (admin.isActive === false) {
      throw new ApiError(403, 'Admin account has been deactivated.');
    }
    req.user = { id: admin._id, email: admin.email, name: admin.name, role: decoded.role };
  } else {
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      throw new ApiError(401, 'User not found or deactivated.');
    }
    req.user = { id: user._id, phone: user.phone, name: user.name, role: 'user' };
  }

  next();
});

const optionalAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role === 'admin' || decoded.role === 'superadmin') {
      const admin = await Admin.findById(decoded.id);
      if (admin && admin.isActive !== false) {
        req.user = { id: admin._id, email: admin.email, name: admin.name, role: decoded.role };
      } else {
        req.user = null;
      }
    } else {
      const user = await User.findById(decoded.id);
      if (user && user.isActive) {
        req.user = { id: user._id, phone: user.phone, name: user.name, role: 'user' };
      } else {
        req.user = null;
      }
    }
  } catch {
    req.user = null;
  }

  next();
});

module.exports = { authMiddleware, optionalAuth };
