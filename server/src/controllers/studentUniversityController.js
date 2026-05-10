const UniversityInviteCode = require('../models/UniversityInviteCode');
const UserUniversity = require('../models/UserUniversity');
const User = require('../models/User');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../config/logger');

// @desc    Join a university using invite code
// @route   POST /api/university-access/join
const joinUniversity = asyncHandler(async (req, res) => {
  const { code } = req.body;
  if (!code) throw new ApiError(400, 'Invite code is required');

  const inviteCode = await UniversityInviteCode.findOne({
    code: code.toUpperCase().trim(),
    isActive: true,
  });

  if (!inviteCode) throw new ApiError(404, 'Invalid or inactive invite code');

  // Check expiry
  if (inviteCode.expiresAt && new Date() > inviteCode.expiresAt) {
    throw new ApiError(400, 'This invite code has expired');
  }

  // Atomic check-and-increment for usage limit (prevents race condition)
  if (inviteCode.maxUses > 0) {
    const updated = await UniversityInviteCode.findOneAndUpdate(
      { _id: inviteCode._id, $expr: { $lt: ['$usedCount', '$maxUses'] } },
      { $inc: { usedCount: 1 } },
      { returnDocument: 'after' }
    );
    if (!updated) {
      throw new ApiError(400, 'This invite code has reached its usage limit');
    }
  } else {
    await UniversityInviteCode.findByIdAndUpdate(inviteCode._id, { $inc: { usedCount: 1 } });
  }

  // Create membership (unique index catches race condition duplicates)
  try {
    await UserUniversity.create({
      user: req.user.id,
      university: inviteCode.university,
      inviteCode: inviteCode._id,
    });
  } catch (err) {
    // Rollback invite code usage on duplicate
    await UniversityInviteCode.findByIdAndUpdate(inviteCode._id, { $inc: { usedCount: -1 } });
    if (err.code === 11000) {
      throw new ApiError(400, 'You have already joined this university');
    }
    throw err;
  }

  // Denormalize on User
  await User.findByIdAndUpdate(req.user.id, {
    $addToSet: { joinedUniversities: inviteCode.university },
  });

  logger.info('Student joined university', {
    userId: req.user.id,
    universityId: inviteCode.university,
    inviteCode: code,
  });

  res.status(200).json(new ApiResponse(200, {
    universityId: inviteCode.university,
  }, 'Successfully joined university'));
});

// @desc    Get my universities
// @route   GET /api/university-access/my-universities
const getMyUniversities = asyncHandler(async (req, res) => {
  const memberships = await UserUniversity.find({ user: req.user.id })
    .populate('university', 'businessName description')
    .sort({ joinedAt: -1 });

  const universities = memberships.map((m) => ({
    id: m.university._id,
    name: m.university.businessName,
    description: m.university.description,
    joinedAt: m.joinedAt,
  }));

  res.status(200).json(new ApiResponse(200, { universities }));
});

// @desc    Get private books from a university
// @route   GET /api/university-access/:universityId/books
const getUniversityPrivateBooks = asyncHandler(async (req, res) => {
  const { universityId } = req.params;
  const { page = 1, limit = 20, stream, semester, course } = req.query;

  // Verify membership
  const membership = await UserUniversity.findOne({
    user: req.user.id,
    university: universityId,
  });
  if (!membership) throw new ApiError(403, 'You are not enrolled in this university');

  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = {
    university: universityId,
    visibility: 'private',
    isPublished: true,
  };
  if (stream) filter.stream = stream;
  if (semester) filter.semester = semester;
  if (course) filter.course = course;

  const [books, total] = await Promise.all([
    Book.find(filter)
      .populate('category', 'name')
      .populate('stream', 'name')
      .populate('semester', 'name number')
      .populate('course', 'name code')
      .populate('teacher', 'name')
      .select('-pdfFile')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Book.countDocuments(filter),
  ]);

  res.status(200).json(new ApiResponse(200, {
    books,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

// @desc    Leave a university
// @route   DELETE /api/university-access/:universityId/leave
const leaveUniversity = asyncHandler(async (req, res) => {
  const { universityId } = req.params;

  const membership = await UserUniversity.findOneAndDelete({
    user: req.user.id,
    university: universityId,
  });
  if (!membership) throw new ApiError(404, 'University membership not found');

  await User.findByIdAndUpdate(req.user.id, {
    $pull: { joinedUniversities: universityId },
  });

  logger.info('Student left university', { userId: req.user.id, universityId });

  res.status(200).json(new ApiResponse(200, null, 'Left university successfully'));
});

module.exports = {
  joinUniversity,
  getMyUniversities,
  getUniversityPrivateBooks,
  leaveUniversity,
};
