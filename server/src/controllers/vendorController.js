const Vendor = require('../models/Vendor');
const Otp = require('../models/Otp');
const Book = require('../models/Book');
const Order = require('../models/Order');
const VendorPayout = require('../models/VendorPayout');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { generateToken } = require('../services/tokenService');
const { generateOtp, sendOtpSms } = require('../services/otpService');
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
const ReadingProgress = require('../models/ReadingProgress');
const Doubt = require('../models/Doubt');
const Bookmark = require('../models/Bookmark');
const { cleanupUploadedFiles } = require('../middleware/uploadMiddleware');

// ============ AUTH ============

// @desc    Vendor registration
// @route   POST /api/vendor/register
const register = asyncHandler(async (req, res) => {
  const { email, password, name, phone, businessName, businessType, description, website, taxId, termsAccepted } = req.body;

  if (!email || !password || !name || !businessName) {
    throw new ApiError(400, 'Email, password, name, and business name are required');
  }

  if (termsAccepted !== true && termsAccepted !== 'true') {
    throw new ApiError(400, 'You must accept the Partner Terms and Conditions');
  }

  const existing = await Vendor.findOne({ email });
  if (existing) throw new ApiError(400, 'Email already registered');

  const vendor = await Vendor.create({
    email, password, name, phone, businessName,
    businessType: businessType || 'author',
    description, website,
    taxId: taxId || '',
    termsAccepted: true,
    status: 'pending',
  });

  res.status(201).json(new ApiResponse(201, {
    vendor: { id: vendor._id, email: vendor.email, name: vendor.name, status: vendor.status },
  }, 'Registration submitted. You will be notified once approved.'));
});

// Helper: validate vendor status and return token
const validateAndLogin = (vendor) => {
  if (vendor.status === 'pending') {
    throw new ApiError(403, 'Your account is pending approval. Please wait for admin review.');
  }
  if (vendor.status === 'rejected') {
    throw new ApiError(403, `Your account was rejected. Reason: ${vendor.rejectionReason || 'Not specified'}`);
  }
  if (vendor.status === 'suspended') {
    throw new ApiError(403, 'Your account has been suspended. Contact support.');
  }

  const token = generateToken({ id: vendor._id, role: 'vendor' });
  return {
    token,
    vendor: {
      id: vendor._id, email: vendor.email, name: vendor.name,
      businessName: vendor.businessName, businessType: vendor.businessType, status: vendor.status,
    },
  };
};

// @desc    Vendor login with email + password
// @route   POST /api/vendor/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) throw new ApiError(400, 'Email and password are required');

  const vendor = await Vendor.findOne({ email: email.toLowerCase() }).select('+password');
  if (!vendor) throw new ApiError(401, 'Invalid email or password');

  const isMatch = await vendor.comparePassword(password);
  if (!isMatch) throw new ApiError(401, 'Invalid email or password');

  const data = validateAndLogin(vendor);
  res.status(200).json(new ApiResponse(200, data));
});

// @desc    Send OTP for vendor mobile login
// @route   POST /api/vendor/send-otp
const sendLoginOtp = asyncHandler(async (req, res) => {
  const { phone } = req.body;

  if (!phone) throw new ApiError(400, 'Phone number is required');

  const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;

  // Check vendor exists with this phone
  const vendor = await Vendor.findOne({ phone: formattedPhone });
  if (!vendor) {
    throw new ApiError(404, 'No vendor account found with this mobile number. Please register first.');
  }

  // Delete existing OTPs
  await Otp.deleteMany({ phone: formattedPhone });

  const otp = generateOtp();

  await new Otp({
    phone: formattedPhone,
    otp,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  }).save();

  await sendOtpSms(formattedPhone, otp);

  res.status(200).json(new ApiResponse(200, { phone: formattedPhone }, 'OTP sent successfully'));
});

// @desc    Verify OTP for vendor mobile login
// @route   POST /api/vendor/verify-otp
const verifyLoginOtp = asyncHandler(async (req, res) => {
  const { phone, otp } = req.body;

  if (!phone || !otp) throw new ApiError(400, 'Phone and OTP are required');

  const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;

  const otpDoc = await Otp.findOne({
    phone: formattedPhone,
    isVerified: false,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!otpDoc) throw new ApiError(400, 'OTP expired or not found. Request a new one.');

  if (otpDoc.attempts >= 3) {
    await Otp.deleteOne({ _id: otpDoc._id });
    throw new ApiError(400, 'Maximum attempts exceeded. Request a new OTP.');
  }

  const isValid = await otpDoc.compareOtp(otp);
  if (!isValid) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    throw new ApiError(400, `Invalid OTP. ${3 - otpDoc.attempts} attempts remaining.`);
  }

  otpDoc.isVerified = true;
  await otpDoc.save();

  const vendor = await Vendor.findOne({ phone: formattedPhone });
  if (!vendor) throw new ApiError(404, 'Vendor not found');

  const data = validateAndLogin(vendor);
  res.status(200).json(new ApiResponse(200, data, 'Login successful'));
});

// @desc    Get vendor profile
// @route   GET /api/vendor/me
const getMe = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findById(req.user.id).select('-password');
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  res.status(200).json(new ApiResponse(200, { vendor }));
});

// @desc    Update vendor profile
// @route   PUT /api/vendor/me
const updateMe = asyncHandler(async (req, res) => {
  const { name, phone, businessName, description, website, bankDetails } = req.body;
  const vendor = await Vendor.findById(req.user.id);
  if (!vendor) throw new ApiError(404, 'Vendor not found');

  if (name) vendor.name = name;
  if (phone) vendor.phone = phone;
  if (businessName) vendor.businessName = businessName;
  if (description !== undefined) vendor.description = description;
  if (website !== undefined) vendor.website = website;
  if (bankDetails && typeof bankDetails === 'object') {
    vendor.bankDetails = {
      ...(vendor.bankDetails?.toObject?.() || vendor.bankDetails || {}),
      ...bankDetails,
    };
  }

  await vendor.save();
  const safeVendor = vendor.toObject();
  delete safeVendor.password;
  res.status(200).json(new ApiResponse(200, { vendor: safeVendor }, 'Profile updated'));
});

// ============ VENDOR BOOKS ============

// @desc    Get vendor's books
// @route   GET /api/vendor/books
const getMyBooks = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const [books, total] = await Promise.all([
    Book.find({ vendor: req.user.id })
      .populate('category', 'name')
      .select('-pdfFile')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Book.countDocuments({ vendor: req.user.id }),
  ]);

  res.status(200).json(new ApiResponse(200, {
    books,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

// @desc    Upload a book (vendor)
// @route   POST /api/vendor/books
const uploadBook = asyncHandler(async (req, res) => {
  const { title, author, description, category, isFree, price, previewPages } = req.body;

  if (!req.files || !req.files.pdfFile) {
    cleanupUploadedFiles(req.files);
    throw new ApiError(400, 'Book file (PDF, EPUB, or TXT) is required');
  }
  if (!title || !String(title).trim() || !category) {
    cleanupUploadedFiles(req.files);
    throw new ApiError(400, 'Title and category are required');
  }

  const pdfFile = req.files.pdfFile[0];
  const coverImage = req.files.coverImage ? req.files.coverImage[0] : null;
  let totalPages;
  try {
    totalPages = await getPageCount(pdfFile.path);
  } catch {
    cleanupUploadedFiles(req.files);
    throw new ApiError(400, 'Failed to process PDF. Ensure it is a valid, uncorrupted PDF file.');
  }

  const bookId = new mongoose.Types.ObjectId();
  let book;
  try {
    const stored = await storeUploadedBookFiles(req, { bookId, pdfFile, coverImage });
    book = await Book.create({
      _id: bookId,
      title, author: author || req.user.name, description, category,
      ...stored,
      coverImage: stored.coverImage || '',
      totalPages,
      previewPages: previewPages || 5,
      isFree: isFree === 'true',
      price: isFree === 'true' ? 0 : parseInt(price) || 0,
      vendor: req.user.id,
      approvalStatus: 'pending', // Needs admin approval
      isPublished: false, // Not live until approved
      pdfVersion: 1,
    });
  } catch (err) {
    cleanupUploadedFiles(req.files);
    throw err;
  }
  commitUploadedBookFiles(req);

  // Update vendor book count
  await Vendor.findByIdAndUpdate(req.user.id, { $inc: { totalBooks: 1 } });
  scheduleBookTextIndex(book._id, { force: true });

  res.status(201).json(new ApiResponse(201, { book }, 'Book uploaded. Pending admin approval.'));
});

// @desc    Update vendor's book
// @route   PUT /api/vendor/books/:id
const updateMyBook = asyncHandler(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, vendor: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found or not yours');

  const { title, author, description, category, isFree, price, previewPages } = req.body;
  if (title) book.title = title;
  if (author) book.author = author;
  if (description !== undefined) book.description = description;
  if (category) book.category = category;
  if (isFree !== undefined) book.isFree = isFree === 'true';
  if (price !== undefined) book.price = parseInt(price) || 0;
  if (previewPages) book.previewPages = parseInt(previewPages) || 5;

  const oldCover = await stageCoverReplacement(req, book);
  await book.save();
  commitUploadedBookFiles(req);
  if (oldCover) await deleteCoverFiles(oldCover);
  res.status(200).json(new ApiResponse(200, { book }, 'Book updated'));
});

// @desc    Delete vendor's book
// @route   DELETE /api/vendor/books/:id
const deleteMyBook = asyncHandler(async (req, res) => {
  const book = await Book.findOneAndDelete({ _id: req.params.id, vendor: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found or not yours');
  await cleanupDeletedBook(book);
  await Vendor.findByIdAndUpdate(req.user.id, { $inc: { totalBooks: -1 } });
  res.status(200).json(new ApiResponse(200, null, 'Book deleted'));
});

// ============ DASHBOARD ============

const readFraction = (row, totalPages) => {
  const total = Math.max(Number(totalPages) || 1, 1);
  const visited = Array.isArray(row.pagesVisited) ? row.pagesVisited.length : 0;
  if (visited > 0) return visited / total;
  return (Number(row.lastPageRead) || 0) / total;
};

const topPages = (rows, bookId) => rows
  .filter((row) => String(row._id.book) === String(bookId))
  .sort((a, b) => b.count - a.count || a._id.pageNumber - b._id.pageNumber)
  .slice(0, 3)
  .map((row) => ({ pageNumber: row._id.pageNumber, count: row.count }));

const readingProofFor = async (vendorId) => {
  const books = await Book.find({ vendor: vendorId }).select('title totalPages').lean();
  if (!books.length) return [];
  const bookIds = books.map((book) => book._id);
  const [orders, progress, doubts, bookmarks] = await Promise.all([
    Order.find({ book: { $in: bookIds }, status: 'paid' }).select('book user').lean(),
    ReadingProgress.find({ book: { $in: bookIds } }).select('book user pagesVisited lastPageRead').lean(),
    Doubt.aggregate([
      { $match: { book: { $in: bookIds } } },
      { $group: { _id: { book: '$book', pageNumber: '$pageNumber' }, count: { $sum: 1 } } },
    ]),
    Bookmark.aggregate([
      { $match: { book: { $in: bookIds } } },
      { $group: { _id: { book: '$book', pageNumber: '$pageNumber' }, count: { $sum: 1 } } },
    ]),
  ]);

  const buyersByBook = new Map();
  for (const order of orders) {
    const key = String(order.book);
    if (!buyersByBook.has(key)) buyersByBook.set(key, new Set());
    buyersByBook.get(key).add(String(order.user));
  }

  return books.map((book) => {
    const buyers = buyersByBook.get(String(book._id)) || new Set();
    let reached25 = 0;
    let reached50 = 0;
    let reached100 = 0;
    for (const row of progress) {
      if (String(row.book) !== String(book._id) || !buyers.has(String(row.user))) continue;
      const fraction = readFraction(row, book.totalPages);
      if (fraction >= 0.25) reached25 += 1;
      if (fraction >= 0.5) reached50 += 1;
      if (fraction >= 1) reached100 += 1;
    }
    return {
      bookId: book._id,
      title: book.title,
      bought: buyers.size,
      reached25,
      reached50,
      reached100,
      topDoubtPages: topPages(doubts, book._id),
      topBookmarkPages: topPages(bookmarks, book._id),
    };
  });
};

// @desc    Vendor dashboard stats
// @route   GET /api/vendor/dashboard
const getDashboard = asyncHandler(async (req, res) => {
  const vendorId = req.user.id;

  const [vendor, recentOrders, bookCount, readingProof] = await Promise.all([
    Vendor.findById(vendorId).select('totalSales totalEarnings totalPaidOut totalBooks commissionRate'),
    Order.find({ vendor: vendorId, status: 'paid' })
      .populate('book', 'title')
      .populate('user', 'name phone')
      .sort({ paidAt: -1 })
      .limit(10),
    Book.countDocuments({ vendor: vendorId }),
    readingProofFor(vendorId),
  ]);

  const pendingPayout = vendor.totalEarnings - vendor.totalPaidOut;

  res.status(200).json(new ApiResponse(200, {
    stats: {
      totalBooks: bookCount,
      totalSales: vendor.totalSales,
      totalEarnings: vendor.totalEarnings,
      totalPaidOut: vendor.totalPaidOut,
      pendingPayout,
      commissionRate: vendor.commissionRate,
    },
    recentOrders,
    readingProof,
  }));
});

// @desc    Vendor payout history
// @route   GET /api/vendor/payouts
const getPayouts = asyncHandler(async (req, res) => {
  const payouts = await VendorPayout.find({ vendor: req.user.id })
    .sort({ createdAt: -1 })
    .limit(50);
  res.status(200).json(new ApiResponse(200, { payouts }));
});

// @desc    Get reads over time for vendor's books
// @route   GET /api/vendor/analytics/reads
const getReadsAnalytics = asyncHandler(async (req, res) => {
  const ReadingSession = require('../models/ReadingSession');
  const vendorBooks = await Book.find({ vendor: req.user.id }).select('_id title').lean();
  const bookIds = vendorBooks.map((b) => b._id);

  const data = await ReadingSession.aggregate([
    { $match: { book: { $in: bookIds } } },
    { $project: {
      date: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt' } },
      book: 1,
    }},
    { $group: {
      _id: { date: '$date', book: '$book' },
      count: { $sum: 1 },
    }},
    { $group: {
      _id: '$_id.date',
      totalReads: { $sum: '$count' },
    }},
    { $sort: { _id: -1 } },
    { $limit: 30 },
  ]);

  res.status(200).json(new ApiResponse(200, {
    reads: data.map((d) => ({ date: d._id, count: d.totalReads })).reverse(),
  }));
});

// @desc    Get drop-off analysis for a book
// @route   GET /api/vendor/analytics/dropoff/:bookId
const getDropoffAnalytics = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const ReadingProgress = require('../models/ReadingProgress');

  const book = await Book.findOne({ _id: bookId, vendor: req.user.id });
  if (!book) throw new ApiError(404, 'Book not found or not owned by you');

  const data = await ReadingProgress.aggregate([
    { $match: { book: book._id, isCompleted: false } },
    { $group: {
      _id: '$lastPageRead',
      readers: { $sum: 1 },
    }},
    { $sort: { _id: 1 } },
  ]);

  const completedCount = await ReadingProgress.countDocuments({ book: book._id, isCompleted: true });

  res.status(200).json(new ApiResponse(200, {
    bookTitle: book.title,
    totalPages: book.totalPages,
    dropoff: data.map((d) => ({ page: d._id, readers: d.readers })),
    completedCount,
  }));
});

// @desc    Get revenue trends for vendor
// @route   GET /api/vendor/analytics/revenue
const getRevenueAnalytics = asyncHandler(async (req, res) => {
  const Order = require('../models/Order');

  const data = await Order.aggregate([
    { $match: { vendor: req.user.id, status: 'paid' } },
    { $project: {
      month: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
      vendorEarning: 1,
      amount: 1,
    }},
    { $group: {
      _id: '$month',
      totalRevenue: { $sum: '$amount' },
      totalEarnings: { $sum: '$vendorEarning' },
      orders: { $sum: 1 },
    }},
    { $sort: { _id: -1 } },
    { $limit: 12 },
  ]);

  res.status(200).json(new ApiResponse(200, {
    revenue: data.map((d) => ({
      month: d._id,
      revenue: d.totalRevenue,
      earnings: d.totalEarnings,
      orders: d.orders,
    })).reverse(),
  }));
});

module.exports = {
  register, login, sendLoginOtp, verifyLoginOtp,
  getMe, updateMe,
  getMyBooks, uploadBook, updateMyBook, deleteMyBook,
  getDashboard, getPayouts,
  getReadsAnalytics, getDropoffAnalytics, getRevenueAnalytics,
};
