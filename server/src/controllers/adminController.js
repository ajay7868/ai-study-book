const User = require('../models/User');
const Book = require('../models/Book');
const Order = require('../models/Order');
const Category = require('../models/Category');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

// @desc    Get dashboard statistics
// @route   GET /api/admin/dashboard
const getDashboardStats = asyncHandler(async (req, res) => {
  const [totalUsers, totalBooks, totalCategories, totalOrders, revenueResult, recentOrders, timeSeriesRevenue, categorySplit] =
    await Promise.all([
      User.countDocuments(),
      Book.countDocuments({ isPublished: true }),
      Category.countDocuments({ isActive: true }),
      Order.countDocuments({ status: 'paid' }),
      Order.aggregate([
        { $match: { status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Order.find({ status: 'paid' })
        .populate('user', 'phone name')
        .populate('book', 'title')
        .sort({ paidAt: -1 })
        .limit(10),
      Order.aggregate([
        { $match: { status: 'paid' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } },
            revenue: { $sum: '$amount' },
            sales: { $sum: 1 },
          }
        },
        { $sort: { _id: 1 } },
        { $limit: 6 }
      ]),
      Book.aggregate([
        { $match: { isPublished: true } },
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 }
          }
        },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'categoryInfo'
          }
        },
        { $unwind: '$categoryInfo' },
        {
          $project: {
            name: '$categoryInfo.name',
            count: 1
          }
        }
      ])
    ]);

  const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;

  res.status(200).json(
    new ApiResponse(200, {
      stats: {
        totalUsers,
        totalBooks,
        totalCategories,
        totalOrders,
        totalRevenue,
      },
      recentOrders,
      timeSeriesRevenue: timeSeriesRevenue.map(d => ({
        month: d._id,
        revenue: d.revenue / 100, // convert to Rupees
        sales: d.sales
      })),
      categorySplit
    })
  );
});

// @desc    Get all users
// @route   GET /api/admin/users
const getUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = {};
  if (search) {
    const raw = String(search).slice(0, 64);
    const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'i');
    filter.$or = [
      { phone: { $regex: re } },
      { name: { $regex: re } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-purchasedBooks')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    User.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      users,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    })
  );
});

// @desc    Get single user with purchase history
// @route   GET /api/admin/users/:id
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).populate(
    'purchasedBooks',
    'title author price'
  );

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const orderCount = await Order.countDocuments({ user: user._id, status: 'paid' });

  res.status(200).json(
    new ApiResponse(200, { user, orderCount })
  );
});

// @desc    Get all orders (admin view)
// @route   GET /api/admin/orders
const getAdminOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = {};
  if (status) {
    filter.status = status;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'phone name')
      .populate('book', 'title author price')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Order.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      orders,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    })
  );
});

// @desc    Get all books (admin view - includes unpublished, vendor books, pending)
// @route   GET /api/admin/books
const getAdminBooks = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, approvalStatus, vendor, search } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = {};
  if (approvalStatus) filter.approvalStatus = approvalStatus;
  if (vendor === 'true') filter.vendor = { $ne: null };
  if (vendor === 'false') filter.vendor = null;
  if (search) filter.$text = { $search: search };

  const [books, total] = await Promise.all([
    Book.find(filter)
      .populate('category', 'name')
      .populate('vendor', 'name businessName')
      .select('-pdfFile')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Book.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      books,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    })
  );
});

module.exports = { getDashboardStats, getUsers, getUserById, getAdminOrders, getAdminBooks };
