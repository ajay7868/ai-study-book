const Recommendation = require('../models/Recommendation');
const ReadingProgress = require('../models/ReadingProgress');
const Favorite = require('../models/Favorite');
const Book = require('../models/Book');
const Order = require('../models/Order');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get personalized recommendations
// @route   GET /api/recommendations
const getRecommendations = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // Check cache first
  const cached = await Recommendation.findOne({ user: userId })
    .populate('books.book', 'title author coverImage slug price isFree averageRating category')
    .populate('books.book');

  if (cached && cached.books.length > 0) {
    const validBooks = cached.books.filter((b) => b.book);
    return res.status(200).json(new ApiResponse(200, { recommendations: validBooks, cached: true }));
  }

  // Generate fresh recommendations
  const recommendations = await generateRecommendations(userId);

  res.status(200).json(new ApiResponse(200, { recommendations, cached: false }));
});

// @desc    Force refresh recommendations
// @route   POST /api/recommendations/refresh
const refreshRecommendations = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // Delete old cache
  await Recommendation.deleteMany({ user: userId });

  const recommendations = await generateRecommendations(userId);

  res.status(200).json(new ApiResponse(200, { recommendations }));
});

async function generateRecommendations(userId) {
  // 1. Get user's reading history
  const [readProgress, favorites, orders] = await Promise.all([
    ReadingProgress.find({ user: userId }).select('book').lean(),
    Favorite.find({ user: userId }).select('book').lean(),
    Order.find({ user: userId, status: 'paid' }).select('book').lean(),
  ]);

  const readBookIds = readProgress.map((p) => p.book.toString());
  const favBookIds = favorites.map((f) => f.book.toString());
  const purchasedIds = orders.map((o) => o.book.toString());
  const allUserBookIds = [...new Set([...readBookIds, ...favBookIds, ...purchasedIds])];

  if (allUserBookIds.length === 0) {
    // New user: return popular books
    const popular = await Book.find({ isPublished: true })
      .select('title author coverImage slug price isFree averageRating category')
      .populate('category', 'name')
      .sort({ averageRating: -1, totalReviews: -1 })
      .limit(8);

    const recs = popular.map((book) => ({
      book,
      reason: 'Popular on the platform',
      score: book.averageRating,
    }));

    return recs;
  }

  // 2. Get categories of books the user has read
  const userBooks = await Book.find({ _id: { $in: allUserBookIds } }).select('category').lean();
  const userCategories = [...new Set(userBooks.map((b) => b.category?.toString()).filter(Boolean))];

  // 3. Collaborative filtering: find books read by users with similar taste
  const mongoose = require('mongoose');
  const userObjectIds = allUserBookIds.map((id) => new mongoose.Types.ObjectId(id));

  const collaborativeResults = await ReadingProgress.aggregate([
    // Find other users who read the same books
    { $match: { book: { $in: userObjectIds }, user: { $ne: userId } } },
    { $group: { _id: '$user', sharedBooks: { $sum: 1 } } },
    { $sort: { sharedBooks: -1 } },
    { $limit: 20 },
    // Get their other books
    { $lookup: {
      from: 'readingprogresses',
      localField: '_id',
      foreignField: 'user',
      as: 'theirProgress',
    }},
    { $unwind: '$theirProgress' },
    { $match: { 'theirProgress.book': { $nin: userObjectIds } } },
    { $group: { _id: '$theirProgress.book', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 10 },
  ]);

  const collaborativeBookIds = collaborativeResults.map((r) => r._id);

  // 4. Category-based recommendations
  const categoryBased = await Book.find({
    _id: { $nin: allUserBookIds },
    category: { $in: userCategories },
    isPublished: true,
  })
    .select('title author coverImage slug price isFree averageRating category')
    .populate('category', 'name')
    .sort({ averageRating: -1 })
    .limit(10);

  // 5. Merge and deduplicate
  const collaborativeBooks = await Book.find({
    _id: { $in: collaborativeBookIds },
    isPublished: true,
  })
    .select('title author coverImage slug price isFree averageRating category')
    .populate('category', 'name');

  const seen = new Set();
  const recommendations = [];

  for (const book of collaborativeBooks) {
    if (!seen.has(book._id.toString())) {
      seen.add(book._id.toString());
      recommendations.push({
        book,
        reason: 'Readers like you also enjoyed this',
        score: 0.9,
      });
    }
  }

  for (const book of categoryBased) {
    if (!seen.has(book._id.toString())) {
      seen.add(book._id.toString());
      const catName = book.category?.name || 'your interests';
      recommendations.push({
        book,
        reason: `Based on your interest in ${catName}`,
        score: 0.7,
      });
    }
  }

  // Limit to 8
  const finalRecs = recommendations.slice(0, 8);

  // Cache results
  if (finalRecs.length > 0) {
    await Recommendation.findOneAndUpdate(
      { user: userId },
      {
        books: finalRecs.map((r) => ({ book: r.book._id, reason: r.reason, score: r.score })),
        basedOn: allUserBookIds.slice(0, 10),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      { upsert: true }
    );
  }

  return finalRecs;
}

module.exports = { getRecommendations, refreshRecommendations };
