const Collection = require('../models/Collection');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// Public: Get all active collections
const getCollections = asyncHandler(async (req, res) => {
  const { type } = req.query;
  const filter = { isActive: true };
  if (type) filter.type = type;

  const collections = await Collection.find(filter)
    .populate('books', 'title author coverImage isFree price averageRating')
    .sort({ sortOrder: 1, createdAt: -1 });

  const result = collections.map((c) => ({
    ...c.toObject(),
    bookCount: c.books.length,
  }));

  res.status(200).json(new ApiResponse(200, { collections: result }));
});

// Public: Get single collection
const getCollectionBySlug = asyncHandler(async (req, res) => {
  const collection = await Collection.findOne({ slug: req.params.slug, isActive: true })
    .populate({
      path: 'books',
      select: '-pdfFile',
      populate: { path: 'category', select: 'name slug' },
    });

  if (!collection) throw new ApiError(404, 'Collection not found');

  res.status(200).json(new ApiResponse(200, { collection }));
});

// Admin CRUD
const createCollection = asyncHandler(async (req, res) => {
  const collection = await Collection.create(req.body);
  res.status(201).json(new ApiResponse(201, { collection }, 'Collection created'));
});

const updateCollection = asyncHandler(async (req, res) => {
  const collection = await Collection.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!collection) throw new ApiError(404, 'Collection not found');
  res.status(200).json(new ApiResponse(200, { collection }, 'Collection updated'));
});

const deleteCollection = asyncHandler(async (req, res) => {
  const collection = await Collection.findByIdAndUpdate(req.params.id, { isActive: false }, { returnDocument: 'after' });
  if (!collection) throw new ApiError(404, 'Collection not found');
  res.status(200).json(new ApiResponse(200, null, 'Collection deactivated'));
});

const getAdminCollections = asyncHandler(async (req, res) => {
  const collections = await Collection.find().sort({ sortOrder: 1 });
  res.status(200).json(new ApiResponse(200, { collections }));
});

module.exports = { getCollections, getCollectionBySlug, createCollection, updateCollection, deleteCollection, getAdminCollections };
