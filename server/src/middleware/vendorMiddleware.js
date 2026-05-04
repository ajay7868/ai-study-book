const jwt = require('jsonwebtoken');
const Vendor = require('../models/Vendor');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const vendorAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Access denied. No token provided.');
  }

  const token = authHeader.split(' ')[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  if (decoded.role !== 'vendor') {
    throw new ApiError(403, 'Vendor access required');
  }

  const vendor = await Vendor.findById(decoded.id);
  if (!vendor) throw new ApiError(401, 'Vendor not found');
  if (vendor.status !== 'approved') {
    throw new ApiError(403, `Vendor account is ${vendor.status}`);
  }

  req.user = { id: vendor._id, email: vendor.email, name: vendor.name, role: 'vendor' };
  next();
});

module.exports = { vendorAuth };
