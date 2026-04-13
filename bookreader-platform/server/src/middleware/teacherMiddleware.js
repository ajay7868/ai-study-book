const jwt = require('jsonwebtoken');
const Teacher = require('../models/Teacher');
const Vendor = require('../models/Vendor');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const teacherAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Access denied. No token provided.');
  }

  const token = authHeader.split(' ')[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  if (decoded.role !== 'teacher') {
    throw new ApiError(403, 'Teacher access required');
  }

  const teacher = await Teacher.findById(decoded.id);
  if (!teacher) throw new ApiError(401, 'Teacher not found');
  if (teacher.status !== 'active') {
    throw new ApiError(403, `Teacher account is ${teacher.status}`);
  }

  const university = await Vendor.findById(teacher.university);
  if (!university || university.status !== 'approved') {
    throw new ApiError(403, 'University account is not active');
  }

  req.user = {
    id: teacher._id,
    email: teacher.email,
    name: teacher.name,
    role: 'teacher',
    universityId: teacher.university,
  };
  next();
});

module.exports = { teacherAuth };
