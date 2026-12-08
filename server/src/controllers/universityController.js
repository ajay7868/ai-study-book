const Vendor = require('../models/Vendor');
const Teacher = require('../models/Teacher');
const Stream = require('../models/Stream');
const Semester = require('../models/Semester');
const Course = require('../models/Course');
const Book = require('../models/Book');
const UniversityInviteCode = require('../models/UniversityInviteCode');
const UserUniversity = require('../models/UserUniversity');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPageCount } = require('../services/pdfService');
const { scheduleBookTextIndex } = require('../services/bookTextIndexService');
const {
  storeUploadedBookFiles,
  commitUploadedBookFiles,
  deleteCoverFiles,
  stageCoverReplacement,
} = require('../services/bookAssetService');
const { cleanupDeletedBook } = require('../services/bookCleanupService');
const mongoose = require('mongoose');
const { sendTeacherInvite } = require('../services/emailService');
const logger = require('../config/logger');
const { DEFAULT_COMMISSION_RATE, INVITE_TOKEN_EXPIRES_HOURS } = require('../utils/constants');
const crypto = require('crypto');

// ============ STREAMS ============

const getStreams = asyncHandler(async (req, res) => {
  const streams = await Stream.find({ university: req.user.id })
    .sort({ name: 1 });
  res.status(200).json(new ApiResponse(200, { streams }));
});

const createStream = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) throw new ApiError(400, 'Stream name is required');

  const stream = await Stream.create({
    name,
    description: description || '',
    university: req.user.id,
  });

  res.status(201).json(new ApiResponse(201, { stream }, 'Stream created'));
});

const updateStream = asyncHandler(async (req, res) => {
  const stream = await Stream.findOne({ _id: req.params.id, university: req.user.id });
  if (!stream) throw new ApiError(404, 'Stream not found');

  const { name, description, isActive } = req.body;
  if (name) stream.name = name;
  if (description !== undefined) stream.description = description;
  if (isActive !== undefined) stream.isActive = isActive;

  await stream.save();
  res.status(200).json(new ApiResponse(200, { stream }, 'Stream updated'));
});

const deleteStream = asyncHandler(async (req, res) => {
  const stream = await Stream.findOne({ _id: req.params.id, university: req.user.id });
  if (!stream) throw new ApiError(404, 'Stream not found');

  // Deactivate child semesters and courses
  await Semester.updateMany({ stream: stream._id }, { isActive: false });
  await Course.updateMany({ stream: stream._id }, { isActive: false });

  stream.isActive = false;
  await stream.save();

  res.status(200).json(new ApiResponse(200, null, 'Stream deactivated'));
});

// ============ SEMESTERS ============

const getSemesters = asyncHandler(async (req, res) => {
  const { streamId } = req.params;

  const stream = await Stream.findOne({ _id: streamId, university: req.user.id });
  if (!stream) throw new ApiError(404, 'Stream not found');

  const semesters = await Semester.find({ stream: streamId })
    .sort({ number: 1 });
  res.status(200).json(new ApiResponse(200, { semesters }));
});

const createSemester = asyncHandler(async (req, res) => {
  const { streamId } = req.params;
  const { name, number } = req.body;

  const stream = await Stream.findOne({ _id: streamId, university: req.user.id });
  if (!stream) throw new ApiError(404, 'Stream not found');
  if (!name || !number) throw new ApiError(400, 'Semester name and number are required');

  const semester = await Semester.create({
    name,
    number: parseInt(number),
    stream: streamId,
    university: req.user.id,
  });

  res.status(201).json(new ApiResponse(201, { semester }, 'Semester created'));
});

const updateSemester = asyncHandler(async (req, res) => {
  const semester = await Semester.findOne({ _id: req.params.id, university: req.user.id });
  if (!semester) throw new ApiError(404, 'Semester not found');

  const { name, number, isActive } = req.body;
  if (name) semester.name = name;
  if (number) semester.number = parseInt(number);
  if (isActive !== undefined) semester.isActive = isActive;

  await semester.save();
  res.status(200).json(new ApiResponse(200, { semester }, 'Semester updated'));
});

const deleteSemester = asyncHandler(async (req, res) => {
  const semester = await Semester.findOne({ _id: req.params.id, university: req.user.id });
  if (!semester) throw new ApiError(404, 'Semester not found');

  await Course.updateMany({ semester: semester._id }, { isActive: false });
  semester.isActive = false;
  await semester.save();

  res.status(200).json(new ApiResponse(200, null, 'Semester deactivated'));
});

// ============ COURSES ============

const getCourses = asyncHandler(async (req, res) => {
  const { semesterId } = req.params;

  const semester = await Semester.findOne({ _id: semesterId, university: req.user.id });
  if (!semester) throw new ApiError(404, 'Semester not found');

  const courses = await Course.find({ semester: semesterId })
    .sort({ name: 1 });
  res.status(200).json(new ApiResponse(200, { courses }));
});

const createCourse = asyncHandler(async (req, res) => {
  const { semesterId } = req.params;
  const { name, code, description } = req.body;

  const semester = await Semester.findOne({ _id: semesterId, university: req.user.id }).populate('stream');
  if (!semester) throw new ApiError(404, 'Semester not found');
  if (!name) throw new ApiError(400, 'Course name is required');

  const course = await Course.create({
    name,
    code: code || '',
    description: description || '',
    semester: semesterId,
    stream: semester.stream._id || semester.stream,
    university: req.user.id,
  });

  res.status(201).json(new ApiResponse(201, { course }, 'Course created'));
});

const updateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findOne({ _id: req.params.id, university: req.user.id });
  if (!course) throw new ApiError(404, 'Course not found');

  const { name, code, description, isActive } = req.body;
  if (name) course.name = name;
  if (code !== undefined) course.code = code;
  if (description !== undefined) course.description = description;
  if (isActive !== undefined) course.isActive = isActive;

  await course.save();
  res.status(200).json(new ApiResponse(200, { course }, 'Course updated'));
});

const deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findOne({ _id: req.params.id, university: req.user.id });
  if (!course) throw new ApiError(404, 'Course not found');

  course.isActive = false;
  await course.save();

  res.status(200).json(new ApiResponse(200, null, 'Course deactivated'));
});

// ============ TEACHERS ============

const getTeachers = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = { university: req.user.id };
  if (status) filter.status = status;

  const teachers = await Teacher.find(filter)
    .select('-password')
    .sort({ createdAt: -1 });
  res.status(200).json(new ApiResponse(200, { teachers }));
});

const inviteTeacher = asyncHandler(async (req, res) => {
  const { email, name, phone, department, designation } = req.body;

  if (!email || !name) throw new ApiError(400, 'Email and name are required');

  const existing = await Teacher.findOne({ email: email.toLowerCase() });
  if (existing) throw new ApiError(400, 'A teacher with this email already exists');

  // Generate secure invite token (one-time use, 24h expiry)
  const inviteToken = crypto.randomBytes(32).toString('hex');
  const inviteTokenExpires = new Date(Date.now() + INVITE_TOKEN_EXPIRES_HOURS * 60 * 60 * 1000);

  // Placeholder password — teacher sets their own via invite link
  const placeholderPassword = crypto.randomBytes(16).toString('hex');

  const teacher = await Teacher.create({
    email,
    password: placeholderPassword,
    name,
    phone: phone || '',
    university: req.user.id,
    department: department || '',
    designation: designation || '',
    inviteToken,
    inviteTokenExpires,
  });

  // Send invitation email with token link (no plaintext password)
  const university = await Vendor.findById(req.user.id);
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  await sendTeacherInvite(
    email,
    university.businessName,
    name,
    inviteToken,
    `${clientUrl}/teacher/setup?token=${inviteToken}&email=${encodeURIComponent(email)}`
  );

  logger.info('Teacher invited', { teacherId: teacher._id, email, universityId: req.user.id });

  res.status(201).json(new ApiResponse(201, {
    teacher: {
      id: teacher._id,
      email: teacher.email,
      name: teacher.name,
      department: teacher.department,
      designation: teacher.designation,
      status: teacher.status,
    },
  }, 'Teacher invited. Login credentials sent via email.'));
});

const updateTeacher = asyncHandler(async (req, res) => {
  const teacher = await Teacher.findOne({ _id: req.params.id, university: req.user.id });
  if (!teacher) throw new ApiError(404, 'Teacher not found');

  const { status, department, designation } = req.body;
  if (status && ['active', 'inactive'].includes(status)) teacher.status = status;
  if (department !== undefined) teacher.department = department;
  if (designation !== undefined) teacher.designation = designation;

  await teacher.save();
  res.status(200).json(new ApiResponse(200, { teacher }, 'Teacher updated'));
});

const removeTeacher = asyncHandler(async (req, res) => {
  const teacher = await Teacher.findOne({ _id: req.params.id, university: req.user.id });
  if (!teacher) throw new ApiError(404, 'Teacher not found');

  teacher.status = 'removed';
  await teacher.save();

  res.status(200).json(new ApiResponse(200, null, 'Teacher removed'));
});

const getTeacherActivity = asyncHandler(async (req, res) => {
  const ReadingProgress = require('../models/ReadingProgress');
  const ReadingSession = require('../models/ReadingSession');

  const teacher = await Teacher.findOne({ _id: req.params.id, university: req.user.id });
  if (!teacher) throw new ApiError(404, 'Teacher not found');

  // Find all books uploaded by this teacher
  const books = await Book.find({ teacher: teacher._id })
    .populate('category', 'name')
    .populate('stream', 'name')
    .populate('semester', 'name number')
    .populate('course', 'name code')
    .sort({ createdAt: -1 });

  const bookIds = books.map((b) => b._id);

  // Fetch student progress for these books
  const progressList = await ReadingProgress.find({ book: { $in: bookIds } })
    .populate('user', 'name email phone')
    .populate('book', 'title totalPages')
    .sort({ lastReadAt: -1 });

  // Fetch session aggregation for these books
  const sessionStats = await ReadingSession.aggregate([
    { $match: { book: { $in: bookIds } } },
    {
      $group: {
        _id: { user: '$user', book: '$book' },
        totalReadingSeconds: { $sum: '$durationSeconds' },
        sessionCount: { $sum: 1 }
      }
    }
  ]);

  // Create a lookup map for session stats
  const sessionMap = {};
  sessionStats.forEach((s) => {
    const key = `${s._id.user}_${s._id.book}`;
    sessionMap[key] = {
      totalReadingMinutes: Math.round(s.totalReadingSeconds / 60),
      sessionCount: s.sessionCount
    };
  });

  // Combine progress with session stats
  const studentProgress = progressList
    .filter((p) => p.user && p.book)
    .map((p) => {
      const key = `${p.user._id}_${p.book._id}`;
      const stats = sessionMap[key] || { totalReadingMinutes: 0, sessionCount: 0 };
      const progressPercentage = p.book.totalPages > 0 
        ? Math.min(100, Math.round((p.lastPageRead / p.book.totalPages) * 100))
        : 0;

      return {
        student: {
          id: p.user._id,
          name: p.user.name,
          email: p.user.email,
          phone: p.user.phone
        },
        book: {
          id: p.book._id,
          title: p.book.title,
          totalPages: p.book.totalPages
        },
        lastPageRead: p.lastPageRead,
        progressPercentage,
        isCompleted: p.isCompleted,
        lastReadAt: p.lastReadAt,
        totalReadingMinutes: stats.totalReadingMinutes,
        sessionCount: stats.sessionCount
      };
    });

  res.status(200).json(new ApiResponse(200, {
    books,
    studentProgress
  }));
});

// ============ INVITE CODES ============

const getInviteCodes = asyncHandler(async (req, res) => {
  const codes = await UniversityInviteCode.find({ university: req.user.id })
    .sort({ createdAt: -1 });
  res.status(200).json(new ApiResponse(200, { inviteCodes: codes }));
});

const createInviteCode = asyncHandler(async (req, res) => {
  const { code, label, maxUses, expiresAt } = req.body;

  const inviteCode = await UniversityInviteCode.create({
    code: code ? code.toUpperCase().trim() : UniversityInviteCode.generateCode(),
    university: req.user.id,
    createdBy: req.user.id,
    label: label || '',
    maxUses: parseInt(maxUses) || 0,
    expiresAt: expiresAt || null,
  });

  res.status(201).json(new ApiResponse(201, { inviteCode }, 'Invite code created'));
});

const updateInviteCode = asyncHandler(async (req, res) => {
  const inviteCode = await UniversityInviteCode.findOne({
    _id: req.params.id,
    university: req.user.id,
  });
  if (!inviteCode) throw new ApiError(404, 'Invite code not found');

  const { label, maxUses, isActive, expiresAt } = req.body;
  if (label !== undefined) inviteCode.label = label;
  if (maxUses !== undefined) inviteCode.maxUses = parseInt(maxUses) || 0;
  if (isActive !== undefined) inviteCode.isActive = isActive;
  if (expiresAt !== undefined) inviteCode.expiresAt = expiresAt || null;

  await inviteCode.save();
  res.status(200).json(new ApiResponse(200, { inviteCode }, 'Invite code updated'));
});

const deleteInviteCode = asyncHandler(async (req, res) => {
  const inviteCode = await UniversityInviteCode.findOneAndDelete({
    _id: req.params.id,
    university: req.user.id,
  });
  if (!inviteCode) throw new ApiError(404, 'Invite code not found');

  res.status(200).json(new ApiResponse(200, null, 'Invite code deleted'));
});

// ============ UNIVERSITY BOOKS ============

const getUniversityBooks = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, stream, semester, course, teacher, visibility } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = { university: req.user.id };
  if (stream) filter.stream = stream;
  if (semester) filter.semester = semester;
  if (course) filter.course = course;
  if (teacher) filter.teacher = teacher;
  if (visibility) filter.visibility = visibility;

  const [books, total] = await Promise.all([
    Book.find(filter)
      .populate('category', 'name')
      .populate('teacher', 'name email')
      .populate('stream', 'name')
      .populate('semester', 'name number')
      .populate('course', 'name code')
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

const uploadUniversityBook = asyncHandler(async (req, res) => {
  const {
    title, author, description, category, isFree, price, previewPages,
    visibility, stream, semester, course,
  } = req.body;

  if (!req.files || !req.files.pdfFile) throw new ApiError(400, 'Book file (PDF, EPUB, or TXT) is required');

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
    isFree: bookVisibility === 'public_paid' ? (isFree === 'true') : true,
    price: bookVisibility === 'public_paid' ? (parseInt(price) || 0) : 0,
    vendor: req.user.id,
    university: req.user.id,
    teacher: null,
    stream: stream || null,
    semester: semester || null,
    course: course || null,
    visibility: bookVisibility,
    approvalStatus: 'approved',
    isPublished: true,
    pdfVersion: 1,
  });

  commitUploadedBookFiles(req);

  await Vendor.findByIdAndUpdate(req.user.id, { $inc: { totalBooks: 1 } });
  scheduleBookTextIndex(book._id, { force: true });

  res.status(201).json(new ApiResponse(201, { book }, 'Book uploaded successfully'));
});

const updateUniversityBook = asyncHandler(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, university: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found');

  const { title, author, description, category, isFree, price, previewPages, stream, semester, course } = req.body;
  if (title) book.title = title;
  if (author) book.author = author;
  if (description !== undefined) book.description = description;
  if (category) book.category = category;
  if (isFree !== undefined) book.isFree = isFree === 'true';
  if (price !== undefined) book.price = parseInt(price) || 0;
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

const deleteUniversityBook = asyncHandler(async (req, res) => {
  const book = await Book.findOneAndDelete({ _id: req.params.id, university: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found');
  await cleanupDeletedBook(book);
  await Vendor.findByIdAndUpdate(req.user.id, { $inc: { totalBooks: -1 } });
  res.status(200).json(new ApiResponse(200, null, 'Book deleted'));
});

const setBookVisibility = asyncHandler(async (req, res) => {
  const { visibility } = req.body;
  if (!visibility || !['public_free', 'public_paid', 'private'].includes(visibility)) {
    throw new ApiError(400, 'Valid visibility is required (public_free, public_paid, private)');
  }

  const book = await Book.findOne({ _id: req.params.id, university: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found');

  book.visibility = visibility;
  if (visibility === 'public_free' || visibility === 'private') {
    book.isFree = true;
    book.price = 0;
  }

  await book.save();
  res.status(200).json(new ApiResponse(200, { book }, 'Book visibility updated'));
});

// ============ ANALYTICS ============

const getUniversityAnalytics = asyncHandler(async (req, res) => {
  const universityId = req.user.id;

  const [bookCount, teacherCount, studentCount, activeBooks] = await Promise.all([
    Book.countDocuments({ university: universityId }),
    Teacher.countDocuments({ university: universityId, status: { $ne: 'removed' } }),
    UserUniversity.countDocuments({ university: universityId }),
    Book.countDocuments({ university: universityId, isPublished: true }),
  ]);

  res.status(200).json(new ApiResponse(200, {
    stats: {
      totalBooks: bookCount,
      activeBooks,
      totalTeachers: teacherCount,
      enrolledStudents: studentCount,
    },
  }));
});

module.exports = {
  getStreams, createStream, updateStream, deleteStream,
  getSemesters, createSemester, updateSemester, deleteSemester,
  getCourses, createCourse, updateCourse, deleteCourse,
  getTeachers, inviteTeacher, updateTeacher, removeTeacher, getTeacherActivity,
  getInviteCodes, createInviteCode, updateInviteCode, deleteInviteCode,
  getUniversityBooks, uploadUniversityBook, updateUniversityBook, deleteUniversityBook, setBookVisibility,
  getUniversityAnalytics,
};
