const Vendor = require('../models/Vendor');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const requireUniversity = asyncHandler(async (req, res, next) => {
  const vendor = await Vendor.findById(req.user.id);
  if (!vendor || vendor.businessType !== 'institution') {
    throw new ApiError(403, 'University access required');
  }
  req.university = vendor;
  next();
});

module.exports = { requireUniversity };
