const Notification = require('../models/Notification');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get notifications for current user
// @route   GET /api/notifications
const getNotifications = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  // Determine recipient model from user role
  const recipientModel = req.user.role === 'vendor' ? 'Vendor'
    : (req.user.role === 'admin' || req.user.role === 'superadmin') ? 'Admin'
    : 'User';

  const filter = { recipient: req.user.id, recipientModel };

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, isRead: false }),
  ]);

  res.status(200).json(new ApiResponse(200, {
    notifications,
    unreadCount,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

// @desc    Get unread count
// @route   GET /api/notifications/unread-count
const getUnreadCount = asyncHandler(async (req, res) => {
  const recipientModel = req.user.role === 'vendor' ? 'Vendor'
    : (req.user.role === 'admin' || req.user.role === 'superadmin') ? 'Admin'
    : 'User';

  const count = await Notification.countDocuments({
    recipient: req.user.id,
    recipientModel,
    isRead: false,
  });

  res.status(200).json(new ApiResponse(200, { unreadCount: count }));
});

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
const markRead = asyncHandler(async (req, res) => {
  await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user.id },
    { isRead: true }
  );
  res.status(200).json(new ApiResponse(200, null, 'Marked as read'));
});

// @desc    Mark all as read
// @route   PUT /api/notifications/read-all
const markAllRead = asyncHandler(async (req, res) => {
  const recipientModel = req.user.role === 'vendor' ? 'Vendor'
    : (req.user.role === 'admin' || req.user.role === 'superadmin') ? 'Admin'
    : 'User';

  await Notification.updateMany(
    { recipient: req.user.id, recipientModel, isRead: false },
    { isRead: true }
  );
  res.status(200).json(new ApiResponse(200, null, 'All marked as read'));
});

module.exports = { getNotifications, getUnreadCount, markRead, markAllRead };
