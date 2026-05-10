const Vendor = require('../models/Vendor');
const Book = require('../models/Book');
const VendorPayout = require('../models/VendorPayout');
const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const {
  notifyVendorApproved, notifyVendorRejected, notifyVendorSuspended,
  notifyVendorBookApproved, notifyVendorBookRejected,
} = require('../services/notificationService');
const {
  notifyVendorApprovedInApp, notifyVendorRejectedInApp, notifyVendorSuspendedInApp,
  notifyVendorRestoredInApp, notifyBookApprovedInApp, notifyBookRejectedInApp,
} = require('../services/notifyService');

// @desc    Get all vendors
const getVendors = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
  const filter = {};
  if (status) filter.status = status;

  const [vendors, total] = await Promise.all([
    Vendor.find(filter).select('-password').sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum),
    Vendor.countDocuments(filter),
  ]);

  res.status(200).json(new ApiResponse(200, {
    vendors,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

// @desc    Get single vendor
const getVendorById = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id).select('-password');
  if (!vendor) throw new ApiError(404, 'Vendor not found');

  const books = await Book.find({ vendor: vendor._id }).select('title approvalStatus isFree price totalPages createdAt').sort({ createdAt: -1 });

  res.status(200).json(new ApiResponse(200, { vendor, books }));
});

// @desc    Approve vendor
const approveVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findByIdAndUpdate(
    req.params.id,
    { status: 'approved', approvedAt: new Date(), rejectionReason: '' },
    { returnDocument: 'after' }
  ).select('-password');
  if (!vendor) throw new ApiError(404, 'Vendor not found');

  notifyVendorApproved(vendor.phone, vendor.name).catch(() => {});
  notifyVendorApprovedInApp(vendor._id);

  res.status(200).json(new ApiResponse(200, { vendor }, 'Vendor approved. Notified.'));
});

// @desc    Reject vendor
const rejectVendor = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const vendor = await Vendor.findByIdAndUpdate(
    req.params.id,
    { status: 'rejected', rejectionReason: reason || 'Not specified' },
    { returnDocument: 'after' }
  ).select('-password');
  if (!vendor) throw new ApiError(404, 'Vendor not found');

  notifyVendorRejected(vendor.phone, vendor.name, reason || 'Not specified').catch(() => {});
  notifyVendorRejectedInApp(vendor._id, reason || 'Not specified');

  res.status(200).json(new ApiResponse(200, { vendor }, 'Vendor rejected. Notified.'));
});

// @desc    Suspend vendor
const suspendVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findByIdAndUpdate(req.params.id, { status: 'suspended' }, { returnDocument: 'after' }).select('-password');
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  // Unpublish all vendor's books
  await Book.updateMany({ vendor: vendor._id }, { isPublished: false });

  notifyVendorSuspended(vendor.phone, vendor.name).catch(() => {});
  notifyVendorSuspendedInApp(vendor._id);

  res.status(200).json(new ApiResponse(200, { vendor }, 'Vendor suspended. Notified.'));
});

// @desc    Restore vendor (from suspended/rejected → approved, re-publish books)
const restoreVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) throw new ApiError(404, 'Vendor not found');

  if (vendor.status === 'approved') {
    throw new ApiError(400, 'Vendor is already approved');
  }

  vendor.status = 'approved';
  vendor.approvedAt = new Date();
  vendor.rejectionReason = '';
  await vendor.save();

  // Re-publish all previously approved books
  const restored = await Book.updateMany(
    { vendor: vendor._id, approvalStatus: 'approved' },
    { isPublished: true }
  );

  notifyVendorApproved(vendor.phone, vendor.name).catch(() => {});
  notifyVendorRestoredInApp(vendor._id, restored.modifiedCount);

  res.status(200).json(new ApiResponse(200, {
    vendor,
    booksRestored: restored.modifiedCount,
  }, `Vendor restored. ${restored.modifiedCount} book(s) re-published.`));
});

// @desc    Restore a rejected book (set to approved + published)
const restoreBook = asyncHandler(async (req, res) => {
  const book = await Book.findByIdAndUpdate(
    req.params.bookId,
    { approvalStatus: 'approved', isPublished: true },
    { returnDocument: 'after' }
  ).populate('vendor', 'phone name');

  if (!book) throw new ApiError(404, 'Book not found');

  if (book.vendor?.phone) {
    notifyVendorBookApproved(book.vendor.phone, book.title).catch(() => {});
  }

  res.status(200).json(new ApiResponse(200, { book }, 'Book restored and published. Vendor notified.'));
});

// @desc    Update vendor commission rate
const updateCommission = asyncHandler(async (req, res) => {
  const { commissionRate } = req.body;
  if (commissionRate === undefined || commissionRate < 0 || commissionRate > 100) {
    throw new ApiError(400, 'Commission rate must be 0-100');
  }
  const vendor = await Vendor.findByIdAndUpdate(req.params.id, { commissionRate }, { returnDocument: 'after' }).select('-password');
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  res.status(200).json(new ApiResponse(200, { vendor }, `Commission set to ${commissionRate}%`));
});

// @desc    Get pending vendor books (approval queue)
const getPendingBooks = asyncHandler(async (req, res) => {
  const books = await Book.find({ approvalStatus: 'pending' })
    .populate('vendor', 'name businessName email')
    .populate('category', 'name')
    .sort({ createdAt: -1 });
  res.status(200).json(new ApiResponse(200, { books }));
});

// @desc    Approve a vendor's book
const approveBook = asyncHandler(async (req, res) => {
  const book = await Book.findByIdAndUpdate(
    req.params.bookId,
    { approvalStatus: 'approved', isPublished: true },
    { returnDocument: 'after' }
  ).populate('vendor', 'phone name');

  if (!book) throw new ApiError(404, 'Book not found');

  if (book.vendor) {
    const vid = book.vendor._id || book.vendor;
    if (book.vendor.phone) notifyVendorBookApproved(book.vendor.phone, book.title).catch(() => {});
    notifyBookApprovedInApp(vid, book.title);
  }

  res.status(200).json(new ApiResponse(200, { book }, 'Book approved. Vendor notified.'));
});

// @desc    Reject a vendor's book
const rejectBook = asyncHandler(async (req, res) => {
  const book = await Book.findByIdAndUpdate(
    req.params.bookId,
    { approvalStatus: 'rejected', isPublished: false },
    { returnDocument: 'after' }
  ).populate('vendor', 'phone name');

  if (!book) throw new ApiError(404, 'Book not found');

  if (book.vendor) {
    const vid = book.vendor._id || book.vendor;
    if (book.vendor.phone) notifyVendorBookRejected(book.vendor.phone, book.title).catch(() => {});
    notifyBookRejectedInApp(vid, book.title);
  }

  res.status(200).json(new ApiResponse(200, { book }, 'Book rejected. Vendor notified.'));
});

module.exports = {
  getVendors, getVendorById, approveVendor, rejectVendor, suspendVendor, restoreVendor,
  updateCommission, getPendingBooks, approveBook, rejectBook, restoreBook,
};
