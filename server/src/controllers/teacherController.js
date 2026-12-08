const Teacher = require('../models/Teacher');
const Vendor = require('../models/Vendor');
const Book = require('../models/Book');
const Stream = require('../models/Stream');
const Semester = require('../models/Semester');
const Course = require('../models/Course');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { generateToken } = require('../services/tokenService');
const { getPageCount } = require('../services/pdfService');
const { scheduleBookTextIndex } = require('../services/bookTextIndexService');
const {
  storeUploadedBookFiles,
  commitUploadedBookFiles,
  deleteCoverFiles,
  stageCoverReplacement,
} = require('../services/bookAssetService');
const { cleanupDeletedBook } = require('../services/bookCleanupService');
const logger = require('../config/logger');
const mongoose = require('mongoose');

// ============ AUTH ============

const teacherLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) throw new ApiError(400, 'Email and password are required');

  const teacher = await Teacher.findOne({ email: email.toLowerCase() }).select('+password');
  if (!teacher) throw new ApiError(401, 'Invalid email or password');

  if (teacher.status === 'removed') {
    throw new ApiError(403, 'Your account has been removed. Contact your university.');
  }
  if (teacher.status === 'inactive') {
    throw new ApiError(403, 'Your account is inactive. Contact your university.');
  }

  const isMatch = await teacher.comparePassword(password);
  if (!isMatch) throw new ApiError(401, 'Invalid email or password');

  // Check university is still approved
  const university = await Vendor.findById(teacher.university);
  if (!university || university.status !== 'approved') {
    throw new ApiError(403, 'University account is not active');
  }

  // Mark as accepted on first login
  if (!teacher.acceptedAt) {
    teacher.acceptedAt = new Date();
    await teacher.save();
  }

  const token = generateToken({ id: teacher._id, role: 'teacher' });

  logger.info('Teacher login', { teacherId: teacher._id, email: teacher.email });

  res.status(200).json(new ApiResponse(200, {
    token,
    teacher: {
      id: teacher._id,
      email: teacher.email,
      name: teacher.name,
      department: teacher.department,
      designation: teacher.designation,
      status: teacher.status,
    },
    university: {
      id: university._id,
      name: university.businessName,
    },
  }));
});

// @desc    Set password via invite token (first-time setup)
// @route   POST /api/teacher/set-password
const setPassword = asyncHandler(async (req, res) => {
  const { email, token, newPassword, currentPassword } = req.body;

  if (!email || !newPassword) {
    throw new ApiError(400, 'Email and new password are required');
  }
  if (newPassword.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters');
  }

  const teacher = await Teacher.findOne({ email: email.toLowerCase() }).select('+password');
  if (!teacher) throw new ApiError(404, 'Teacher not found');

  // Token-based setup (from invite link)
  if (token) {
    if (teacher.inviteToken !== token) {
      throw new ApiError(400, 'Invalid invite token');
    }
    if (teacher.inviteTokenExpires && new Date() > teacher.inviteTokenExpires) {
      throw new ApiError(400, 'Invite token has expired. Ask your university to resend the invitation.');
    }

    teacher.password = newPassword;
    teacher.inviteToken = null;
    teacher.inviteTokenExpires = null;
    teacher.acceptedAt = new Date();
    await teacher.save();

    logger.info('Teacher account setup via invite token', { teacherId: teacher._id, email });
    return res.status(200).json(new ApiResponse(200, null, 'Account set up successfully. You can now login.'));
  }

  // Password change (existing login, must provide currentPassword)
  if (!currentPassword) {
    throw new ApiError(400, 'Current password or invite token is required');
  }

  const isMatch = await teacher.comparePassword(currentPassword);
  if (!isMatch) throw new ApiError(401, 'Current password is incorrect');

  teacher.password = newPassword;
  await teacher.save();

  res.status(200).json(new ApiResponse(200, null, 'Password updated successfully'));
});

// ============ PROFILE ============

const getTeacherProfile = asyncHandler(async (req, res) => {
  const teacher = await Teacher.findById(req.user.id)
    .select('-password')
    .populate('university', 'businessName email phone');
  if (!teacher) throw new ApiError(404, 'Teacher not found');
  res.status(200).json(new ApiResponse(200, { teacher }));
});

const updateTeacherProfile = asyncHandler(async (req, res) => {
  const { name, phone, department, designation } = req.body;
  const update = {};
  if (name) update.name = name;
  if (phone !== undefined) update.phone = phone;
  if (department !== undefined) update.department = department;
  if (designation !== undefined) update.designation = designation;

  const teacher = await Teacher.findByIdAndUpdate(req.user.id, update, { returnDocument: 'after' })
    .select('-password');
  res.status(200).json(new ApiResponse(200, { teacher }, 'Profile updated'));
});

// ============ BOOKS ============

const getMyBooks = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const [books, total] = await Promise.all([
    Book.find({ teacher: req.user.id })
      .populate('category', 'name')
      .populate('stream', 'name')
      .populate('semester', 'name number')
      .populate('course', 'name code')
      .select('-pdfFile')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Book.countDocuments({ teacher: req.user.id }),
  ]);

  res.status(200).json(new ApiResponse(200, {
    books,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

const uploadBook = asyncHandler(async (req, res) => {
  const {
    title, author, description, category, previewPages,
    visibility, stream, semester, course,
  } = req.body;

  if (!req.files || !req.files.pdfFile) throw new ApiError(400, 'Book file (PDF, EPUB, or TXT) is required');

  // Validate stream/semester/course belong to teacher's university
  if (stream) {
    const streamDoc = await Stream.findOne({ _id: stream, university: req.user.universityId });
    if (!streamDoc) throw new ApiError(400, 'Invalid stream for your university');
  }
  if (semester) {
    const semDoc = await Semester.findOne({ _id: semester, university: req.user.universityId });
    if (!semDoc) throw new ApiError(400, 'Invalid semester for your university');
  }
  if (course) {
    const courseDoc = await Course.findOne({ _id: course, university: req.user.universityId });
    if (!courseDoc) throw new ApiError(400, 'Invalid course for your university');
  }

  const pdfFile = req.files.pdfFile[0];
  const coverImage = req.files.coverImage ? req.files.coverImage[0] : null;
  let totalPages;
  try {
    totalPages = await getPageCount(pdfFile.path);
  } catch (err) {
    logger.error('PDF page count failed', { error: err.message, path: pdfFile.path });
    throw new ApiError(400, 'Failed to process PDF. Ensure it is a valid PDF file.');
  }

  const bookVisibility = visibility || 'private';

  const bookId = new mongoose.Types.ObjectId();
  const stored = await storeUploadedBookFiles(req, { bookId, pdfFile, coverImage });
  const book = await Book.create({
    _id: bookId,
    title,
    author: author || req.user.name,
    description,
    category,
    ...stored,
    coverImage: stored.coverImage || '',
    totalPages,
    previewPages: previewPages || 5,
    isFree: true,
    price: 0,
    vendor: req.user.universityId,
    university: req.user.universityId,
    teacher: req.user.id,
    stream: stream || null,
    semester: semester || null,
    course: course || null,
    visibility: bookVisibility,
    approvalStatus: 'pending',
    isPublished: false,
    pdfVersion: 1,
  });

  commitUploadedBookFiles(req);

  await Teacher.findByIdAndUpdate(req.user.id, { $inc: { totalBooks: 1 } });
  scheduleBookTextIndex(book._id, { force: true });

  res.status(201).json(new ApiResponse(201, { book }, 'Book uploaded. Pending approval.'));
});

const updateMyBook = asyncHandler(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, teacher: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found or not yours');

  const { title, author, description, category, previewPages, stream, semester, course } = req.body;
  if (title) book.title = title;
  if (author) book.author = author;
  if (description !== undefined) book.description = description;
  if (category) book.category = category;
  if (previewPages) book.previewPages = parseInt(previewPages) || 5;
  if (stream !== undefined) book.stream = stream || null;
  if (semester !== undefined) book.semester = semester || null;
  if (course !== undefined) book.course = course || null;

  const oldCover = await stageCoverReplacement(req, book);
  await book.save();
  commitUploadedBookFiles(req);
  if (oldCover) await deleteCoverFiles(oldCover);
  res.status(200).json(new ApiResponse(200, { book }, 'Book updated'));
});

const deleteMyBook = asyncHandler(async (req, res) => {
  const book = await Book.findOneAndDelete({ _id: req.params.id, teacher: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found or not yours');
  await cleanupDeletedBook(book);
  await Teacher.findByIdAndUpdate(req.user.id, { $inc: { totalBooks: -1 } });
  res.status(200).json(new ApiResponse(200, null, 'Book deleted'));
});

const setBookVisibility = asyncHandler(async (req, res) => {
  const { visibility } = req.body;
  if (!visibility || !['public_free', 'public_paid', 'private'].includes(visibility)) {
    throw new ApiError(400, 'Valid visibility is required (public_free, public_paid, private)');
  }

  const book = await Book.findOne({ _id: req.params.id, teacher: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found or not yours');

  book.visibility = visibility;
  if (visibility === 'public_free' || visibility === 'private') {
    book.isFree = true;
    book.price = 0;
  }

  await book.save();
  res.status(200).json(new ApiResponse(200, { book }, 'Book visibility updated'));
});

// ============ ANALYTICS ============

const getReadsAnalytics = asyncHandler(async (req, res) => {
  const ReadingSession = require('../models/ReadingSession');
  const teacherBooks = await Book.find({ teacher: req.user.id }).select('_id').lean();
  const bookIds = teacherBooks.map((b) => b._id);

  const data = await ReadingSession.aggregate([
    { $match: { book: { $in: bookIds } } },
    { $project: {
      date: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt' } },
      book: 1,
    }},
    { $group: {
      _id: '$date',
      totalReads: { $sum: 1 },
    }},
    { $sort: { _id: -1 } },
    { $limit: 30 },
  ]);

  res.status(200).json(new ApiResponse(200, {
    reads: data.map((d) => ({ date: d._id, count: d.totalReads })).reverse(),
  }));
});

const getOverviewAnalytics = asyncHandler(async (req, res) => {
  const ReadingSession = require('../models/ReadingSession');
  const teacherBooks = await Book.find({ teacher: req.user.id }).select('_id').lean();
  const bookIds = teacherBooks.map((b) => b._id);

  const [totalReads, bookCount] = await Promise.all([
    ReadingSession.countDocuments({ book: { $in: bookIds } }),
    Book.countDocuments({ teacher: req.user.id }),
  ]);

  res.status(200).json(new ApiResponse(200, {
    stats: {
      totalBooks: bookCount,
      totalReads,
    },
  }));
});

// ============ CURRICULUM (read-only) ============

const getUniversityStreams = asyncHandler(async (req, res) => {
  const streams = await Stream.find({ university: req.user.universityId, isActive: true })
    .sort({ name: 1 });
  res.status(200).json(new ApiResponse(200, { streams }));
});

const getSemesters = asyncHandler(async (req, res) => {
  const semesters = await Semester.find({
    stream: req.params.streamId,
    university: req.user.universityId,
    isActive: true,
  }).sort({ number: 1 });
  res.status(200).json(new ApiResponse(200, { semesters }));
});

const getCourses = asyncHandler(async (req, res) => {
  const courses = await Course.find({
    semester: req.params.semesterId,
    university: req.user.universityId,
    isActive: true,
  }).sort({ name: 1 });
  res.status(200).json(new ApiResponse(200, { courses }));
});

module.exports = {
  teacherLogin, setPassword,
  getTeacherProfile, updateTeacherProfile,
  getMyBooks, uploadBook, updateMyBook, deleteMyBook, setBookVisibility,
  getReadsAnalytics, getOverviewAnalytics,
  getUniversityStreams, getSemesters, getCourses,
};
