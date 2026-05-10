const Follow = require('../models/Follow');
const User = require('../models/User');
const ReadingProgress = require('../models/ReadingProgress');
const Review = require('../models/Review');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Follow a user
// @route   POST /api/social/follow/:userId
const followUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  if (userId === req.user.id.toString()) {
    throw new ApiError(400, 'You cannot follow yourself');
  }

  const targetUser = await User.findById(userId);
  if (!targetUser) throw new ApiError(404, 'User not found');

  try {
    // Use findOneAndUpdate with upsert to avoid TOCTOU race condition
    await Follow.findOneAndUpdate(
      { follower: req.user.id, following: userId },
      { follower: req.user.id, following: userId },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(400, 'Already following this user');
    }
    throw err;
  }

  res.status(201).json(new ApiResponse(201, null, 'Followed successfully'));
});

// @desc    Unfollow a user
// @route   DELETE /api/social/follow/:userId
const unfollowUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const deleted = await Follow.findOneAndDelete({ follower: req.user.id, following: userId });
  if (!deleted) throw new ApiError(404, 'Not following this user');

  res.status(200).json(new ApiResponse(200, null, 'Unfollowed'));
});

// @desc    Get my followers
// @route   GET /api/social/followers
const getFollowers = asyncHandler(async (req, res) => {
  const followers = await Follow.find({ following: req.user.id })
    .populate('follower', 'name')
    .sort({ createdAt: -1 })
    .limit(50);

  const count = await Follow.countDocuments({ following: req.user.id });

  res.status(200).json(new ApiResponse(200, {
    followers: followers.map((f) => f.follower),
    count,
  }));
});

// @desc    Get who I follow
// @route   GET /api/social/following
const getFollowing = asyncHandler(async (req, res) => {
  const following = await Follow.find({ follower: req.user.id })
    .populate('following', 'name')
    .sort({ createdAt: -1 })
    .limit(50);

  const count = await Follow.countDocuments({ follower: req.user.id });

  res.status(200).json(new ApiResponse(200, {
    following: following.map((f) => f.following),
    count,
  }));
});

// @desc    Get activity feed from followed users
// @route   GET /api/social/feed
const getFeed = asyncHandler(async (req, res) => {
  const { limit = 20 } = req.query;
  const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 20));

  // Get followed user IDs
  const follows = await Follow.find({ follower: req.user.id }).select('following').lean();
  const followedIds = follows.map((f) => f.following);

  if (followedIds.length === 0) {
    return res.status(200).json(new ApiResponse(200, { activities: [] }));
  }

  // Get recent activities from followed users
  const [completions, reviews] = await Promise.all([
    ReadingProgress.find({
      user: { $in: followedIds },
      isCompleted: true,
    })
      .populate('user', 'name')
      .populate('book', 'title author coverImage slug')
      .sort({ updatedAt: -1 })
      .limit(limitNum),
    Review.find({
      user: { $in: followedIds },
      isApproved: true,
    })
      .populate('user', 'name')
      .populate('book', 'title author coverImage slug')
      .sort({ createdAt: -1 })
      .limit(limitNum),
  ]);

  // Merge and sort by date
  const activities = [
    ...completions.map((c) => ({
      type: 'completed',
      user: c.user,
      book: c.book,
      date: c.updatedAt,
      text: `finished reading "${c.book?.title}"`,
    })),
    ...reviews.map((r) => ({
      type: 'review',
      user: r.user,
      book: r.book,
      date: r.createdAt,
      text: `reviewed "${r.book?.title}" (${r.rating}/5)`,
      rating: r.rating,
    })),
  ]
    .filter((a) => a.book)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, limitNum);

  res.status(200).json(new ApiResponse(200, { activities }));
});

// @desc    Get public profile
// @route   GET /api/social/profile/:userId
const getPublicProfile = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findById(userId).select('name readingStreak earnedBadges createdAt');
  if (!user) throw new ApiError(404, 'User not found');

  const [followerCount, followingCount, booksCompleted] = await Promise.all([
    Follow.countDocuments({ following: userId }),
    Follow.countDocuments({ follower: userId }),
    ReadingProgress.countDocuments({ user: userId, isCompleted: true }),
  ]);

  // Check if current user follows this user
  let isFollowing = false;
  if (req.user) {
    const follow = await Follow.findOne({ follower: req.user.id, following: userId });
    isFollowing = !!follow;
  }

  res.status(200).json(new ApiResponse(200, {
    user: {
      _id: user._id,
      name: user.name,
      readingStreak: user.readingStreak,
      memberSince: user.createdAt,
    },
    followerCount,
    followingCount,
    booksCompleted,
    isFollowing,
  }));
});

module.exports = { followUser, unfollowUser, getFollowers, getFollowing, getFeed, getPublicProfile };
