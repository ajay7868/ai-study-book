const AuthorQA = require('../models/AuthorQA');
const Book = require('../models/Book');
const Admin = require('../models/Admin');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const {
  notifyNewAuthorQuestion,
  notifyQuestionAnswered,
  notifyQuestionThreadReply,
  notifyQuestionMention,
} = require('../services/notifyService');

// Strip HTML tags for defense-in-depth against XSS
const stripHtml = (str) => typeof str === 'string' ? str.replace(/<[^>]*>/g, '') : str;
const ALLOWED_QA_STATUSES = ['pending', 'answered', 'closed'];

const getResponderBookFilter = (reqUser) => {
  if (reqUser.role === 'vendor') {
    return { vendor: reqUser.id };
  }
  if (reqUser.role === 'teacher') {
    return { teacher: reqUser.id };
  }
  throw new ApiError(403, 'Responder role not supported');
};

const canResponderAnswer = (qa, reqUser) => {
  const vendorMatch = qa.book.vendor && qa.book.vendor.toString() === reqUser.id.toString();
  const teacherMatch = qa.book.teacher && qa.book.teacher.toString() === reqUser.id.toString();
  const orphanBook = !qa.book.vendor && !qa.book.teacher;

  if (reqUser.role === 'vendor') return Boolean(vendorMatch);
  if (reqUser.role === 'teacher') return Boolean(teacherMatch);
  if (reqUser.role === 'admin') return Boolean(orphanBook);
  if (reqUser.role === 'superadmin') return true;
  return false;
};

const isResponderRole = (role) => ['vendor', 'teacher', 'admin', 'superadmin'].includes(role);

const getAskedByName = (qa) => qa.user?.name || 'a reader';

const getQuestionSnippet = (qa) => {
  const raw = String(qa.question || '').trim();
  return raw.length > 120 ? `${raw.slice(0, 117)}...` : raw;
};

const extractMentionRoles = (content) => {
  const text = String(content || '').toLowerCase();
  const roles = new Set();
  if (/@teacher\b/.test(text)) roles.add('teacher');
  if (/@publisher\b|@vendor\b|@author\b/.test(text)) roles.add('vendor');
  if (/@manager\b|@admin\b/.test(text)) roles.add('admin');
  return roles;
};

// @desc    Get Q&A for a book
// @route   GET /api/author-qa/:bookId
const getBookQA = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { status, limit = 20 } = req.query;

  const filter = { book: bookId };
  if (status && ALLOWED_QA_STATUSES.includes(status)) {
    filter.status = status;
  }

  const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 20));

  const questions = await AuthorQA.find(filter)
    .populate('user', 'name')
    .populate('answeredBy', 'name')
    .populate('replies.user', 'name')
    .populate('replies.vendor', 'name')
    .populate('replies.teacher', 'name')
    .populate('replies.admin', 'name')
    .sort({ createdAt: -1 })
    .limit(limitNum);

  const total = await AuthorQA.countDocuments(filter);

  res.status(200).json(new ApiResponse(200, { questions, total }));
});

// @desc    Ask a question
// @route   POST /api/author-qa/:bookId
const askQuestion = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { question } = req.body;

  if (!question || !question.trim()) throw new ApiError(400, 'Question is required');

  const book = await Book.findById(bookId).select('title isPublished vendor teacher');
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');

  const qa = await AuthorQA.create({
    book: bookId,
    user: req.user.id,
    question: stripHtml(question.trim()),
  });

  const recipients = [];
  if (book.vendor) recipients.push({ id: book.vendor, model: 'Vendor' });
  if (book.teacher) recipients.push({ id: book.teacher, model: 'Teacher' });
  if (!book.vendor && !book.teacher) {
    const adminRecipients = await Admin.find({ role: { $in: ['admin', 'superadmin'] } }).select('_id role').lean();
    adminRecipients.forEach((admin) => recipients.push({ id: admin._id, model: 'Admin' }));
  }

  if (recipients.length > 0) {
    await Promise.all(recipients.map((recipient) =>
      notifyNewAuthorQuestion({
        recipientId: recipient.id,
        recipientModel: recipient.model,
        bookId: book._id,
        bookTitle: book.title,
        questionId: qa._id,
        question: qa.question,
        askedByName: req.user.name,
      })));
  }

  res.status(201).json(new ApiResponse(201, { qa }, 'Question submitted'));
});

// @desc    Vendor answers a question
// @route   PUT /api/author-qa/:qaId/answer
const answerQuestion = asyncHandler(async (req, res) => {
  const { answer } = req.body;
  if (!answer || !answer.trim()) throw new ApiError(400, 'Answer is required');

  const qa = await AuthorQA.findById(req.params.qaId)
    .populate('book', 'title vendor teacher');
  if (!qa) throw new ApiError(404, 'Question not found');

  if (!canResponderAnswer(qa, req.user)) {
    throw new ApiError(403, 'Not authorized to answer this question');
  }

  qa.answer = stripHtml(answer.trim());
  qa.answeredBy = req.user.id;
  qa.answeredByModel = req.user.role === 'teacher'
    ? 'Teacher'
    : req.user.role === 'vendor'
      ? 'Vendor'
      : 'Admin';
  qa.answeredAt = new Date();
  qa.status = 'answered';
  await qa.save();

  await notifyQuestionAnswered({
    userId: qa.user,
    bookId: qa.book._id,
    bookTitle: qa.book.title,
    questionId: qa._id,
    question: getQuestionSnippet(qa),
    responderName: req.user.name,
    responderRole: req.user.role,
  });

  res.status(200).json(new ApiResponse(200, { qa }, 'Answer posted'));
});

// @desc    Add reply to a thread
// @route   POST /api/author-qa/:qaId/reply
const addReply = asyncHandler(async (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) throw new ApiError(400, 'Reply content is required');

  const qa = await AuthorQA.findById(req.params.qaId)
    .populate('book', 'title vendor teacher')
    .populate('user', 'name');
  if (!qa) throw new ApiError(404, 'Question not found');

  if (req.user && isResponderRole(req.user.role) && !canResponderAnswer(qa, req.user)) {
    throw new ApiError(403, 'Not authorized to reply to this question');
  }

  if (qa.replies.length >= 50) throw new ApiError(400, 'Maximum replies reached');

  const reply = { content: stripHtml(content.trim()), createdAt: new Date() };
  if (req.user && req.user.role === 'vendor') {
    reply.vendor = req.user.id;
  } else if (req.user && req.user.role === 'teacher') {
    reply.teacher = req.user.id;
  } else if (req.user && (req.user.role === 'admin' || req.user.role === 'superadmin')) {
    reply.admin = req.user.id;
  } else if (req.user) {
    reply.user = req.user.id;
  }

  qa.replies.push(reply);

  // First responder reply upgrades thread to answered state.
  if (isResponderRole(req.user.role) && !qa.answer && qa.status === 'pending') {
    qa.answer = reply.content;
    qa.answeredBy = req.user.id;
    qa.answeredByModel = req.user.role === 'teacher'
      ? 'Teacher'
      : req.user.role === 'vendor'
        ? 'Vendor'
        : 'Admin';
    qa.answeredAt = new Date();
    qa.status = 'answered';
  }

  await qa.save();

  const recipients = [];
  const recipientSet = new Set();
  const addRecipient = (id, model, reason = 'thread') => {
    if (!id) return;
    const key = `${model}:${id.toString()}`;
    if (recipientSet.has(key)) return;
    recipientSet.add(key);
    recipients.push({ id, model, reason });
  };
  const currentUserId = req.user.id.toString();
  if (qa.user && qa.user._id.toString() !== currentUserId) {
    addRecipient(qa.user._id, 'User', 'thread');
  }
  if (qa.book.vendor && qa.book.vendor.toString() !== currentUserId) {
    addRecipient(qa.book.vendor, 'Vendor', 'thread');
  }
  if (qa.book.teacher && qa.book.teacher.toString() !== currentUserId) {
    addRecipient(qa.book.teacher, 'Teacher', 'thread');
  }
  if (!qa.book.vendor && !qa.book.teacher) {
    const adminRecipients = await Admin.find({ role: { $in: ['admin', 'superadmin'] } }).select('_id').lean();
    adminRecipients
      .filter((admin) => admin._id.toString() !== currentUserId)
      .forEach((admin) => addRecipient(admin._id, 'Admin', 'thread'));
  }

  const mentionedRoles = extractMentionRoles(reply.content);
  if (mentionedRoles.has('teacher') && qa.book.teacher && qa.book.teacher.toString() !== currentUserId) {
    addRecipient(qa.book.teacher, 'Teacher', 'mention');
  }
  if (mentionedRoles.has('vendor') && qa.book.vendor && qa.book.vendor.toString() !== currentUserId) {
    addRecipient(qa.book.vendor, 'Vendor', 'mention');
  }
  if (mentionedRoles.has('admin')) {
    const adminRecipients = await Admin.find({ role: { $in: ['admin', 'superadmin'] } }).select('_id').lean();
    adminRecipients
      .filter((admin) => admin._id.toString() !== currentUserId)
      .forEach((admin) => addRecipient(admin._id, 'Admin', 'mention'));
  }

  await Promise.all(recipients.map((recipient) => {
    if (recipient.reason === 'mention') {
      return notifyQuestionMention({
        recipientId: recipient.id,
        recipientModel: recipient.model,
        bookId: qa.book._id,
        bookTitle: qa.book.title,
        questionId: qa._id,
        question: getQuestionSnippet(qa),
        actorName: req.user.name || getAskedByName(qa),
        mentionLabel: recipient.model === 'Teacher' ? '@teacher' : recipient.model === 'Vendor' ? '@publisher' : '@manager',
      });
    }
    return notifyQuestionThreadReply({
      recipientId: recipient.id,
      recipientModel: recipient.model,
      bookId: qa.book._id,
      bookTitle: qa.book.title,
      questionId: qa._id,
      question: getQuestionSnippet(qa),
      actorName: req.user.name || getAskedByName(qa),
      actorRole: req.user.role || 'user',
    });
  }));

  res.status(201).json(new ApiResponse(201, { qa }, 'Reply added'));
});

// @desc    Upvote a question
// @route   PUT /api/author-qa/:qaId/upvote
const upvoteQuestion = asyncHandler(async (req, res) => {
  const qa = await AuthorQA.findById(req.params.qaId);
  if (!qa) throw new ApiError(404, 'Question not found');

  const userId = req.user.id.toString();
  const hasUpvoted = qa.upvotes.some((id) => id.toString() === userId);

  if (hasUpvoted) {
    qa.upvotes = qa.upvotes.filter((id) => id.toString() !== userId);
  } else {
    qa.upvotes.push(req.user.id);
  }

  await qa.save();

  res.status(200).json(new ApiResponse(200, { upvotes: qa.upvotes.length, hasUpvoted: !hasUpvoted }));
});

const getResponderQA = asyncHandler(async (req, res) => {
  const { status = 'pending', limit = 50 } = req.query;
  const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 50));
  const normalizedStatus = status === 'all' ? null : status;

  if (normalizedStatus && !ALLOWED_QA_STATUSES.includes(normalizedStatus)) {
    throw new ApiError(400, 'Invalid status filter');
  }

  const responderFilter = getResponderBookFilter(req.user);
  const responderBooks = await Book.find(responderFilter).select('_id title').lean();
  const bookIds = responderBooks.map((b) => b._id);

  const filter = { book: { $in: bookIds } };
  if (normalizedStatus) {
    filter.status = normalizedStatus;
  }

  const questions = await AuthorQA.find(filter)
    .populate('user', 'name')
    .populate('book', 'title')
    .populate('answeredBy', 'name')
    .populate('replies.user', 'name')
    .populate('replies.vendor', 'name')
    .populate('replies.teacher', 'name')
    .populate('replies.admin', 'name')
    .sort({ createdAt: -1 })
    .limit(limitNum);

  res.status(200).json(new ApiResponse(200, { questions }));
});

// @desc    Get questions for vendor's books
// @route   GET /api/vendor/qa
const getVendorQA = asyncHandler(async (req, res) => getResponderQA(req, res));

// @desc    Get questions for teacher's books
// @route   GET /api/teacher/qa
const getTeacherQA = asyncHandler(async (req, res) => getResponderQA(req, res));

// @desc    Get Q&A for admin panel (superadmin sees all, admin sees admin-uploaded books)
// @route   GET /api/admin/qa
const getAdminQA = asyncHandler(async (req, res) => {
  const { status = 'all', limit = 100, bookId, scope = 'all' } = req.query;
  const limitNum = Math.min(200, Math.max(1, parseInt(limit) || 100));
  const normalizedStatus = status === 'all' ? null : status;

  if (normalizedStatus && !ALLOWED_QA_STATUSES.includes(normalizedStatus)) {
    throw new ApiError(400, 'Invalid status filter');
  }
  if (!['all', 'admin_books'].includes(scope)) {
    throw new ApiError(400, 'Invalid scope filter');
  }

  const filter = {};
  if (normalizedStatus) filter.status = normalizedStatus;
  if (bookId) filter.book = bookId;

  if (req.user.role !== 'superadmin' || scope === 'admin_books') {
    const adminBooks = await Book.find({ vendor: null, teacher: null }).select('_id').lean();
    filter.book = { $in: adminBooks.map((book) => book._id) };
  }

  const questions = await AuthorQA.find(filter)
    .populate('user', 'name phone')
    .populate('book', 'title author vendor teacher')
    .populate('answeredBy', 'name email')
    .populate('replies.user', 'name')
    .populate('replies.vendor', 'name')
    .populate('replies.teacher', 'name')
    .populate('replies.admin', 'name email')
    .sort({ createdAt: -1 })
    .limit(limitNum);

  res.status(200).json(new ApiResponse(200, { questions, total: questions.length }));
});

module.exports = {
  getBookQA,
  askQuestion,
  answerQuestion,
  addReply,
  upvoteQuestion,
  getVendorQA,
  getTeacherQA,
  getAdminQA,
};
