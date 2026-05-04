const ReadingList = require('../models/ReadingList');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get my reading lists
// @route   GET /api/reading-lists
const getMyLists = asyncHandler(async (req, res) => {
  const lists = await ReadingList.find({ user: req.user.id })
    .populate('books', 'title author coverImage slug')
    .sort({ updatedAt: -1 });

  res.status(200).json(new ApiResponse(200, { lists }));
});

// @desc    Create a reading list
// @route   POST /api/reading-lists
const createList = asyncHandler(async (req, res) => {
  const { title, description, isPublic } = req.body;

  if (!title) throw new ApiError(400, 'Title is required');

  const count = await ReadingList.countDocuments({ user: req.user.id });
  if (count >= 20) throw new ApiError(400, 'Maximum 20 reading lists allowed');

  const list = await ReadingList.create({
    user: req.user.id,
    title,
    description: description || '',
    isPublic: isPublic !== false,
  });

  res.status(201).json(new ApiResponse(201, { list }, 'Reading list created'));
});

// @desc    Update a reading list
// @route   PUT /api/reading-lists/:id
const updateList = asyncHandler(async (req, res) => {
  const list = await ReadingList.findOne({ _id: req.params.id, user: req.user.id });
  if (!list) throw new ApiError(404, 'Reading list not found');

  const { title, description, isPublic } = req.body;
  if (title) list.title = title;
  if (description !== undefined) list.description = description;
  if (isPublic !== undefined) list.isPublic = isPublic;

  await list.save();

  res.status(200).json(new ApiResponse(200, { list }, 'Reading list updated'));
});

// @desc    Delete a reading list
// @route   DELETE /api/reading-lists/:id
const deleteList = asyncHandler(async (req, res) => {
  const list = await ReadingList.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!list) throw new ApiError(404, 'Reading list not found');

  res.status(200).json(new ApiResponse(200, null, 'Reading list deleted'));
});

// @desc    Add book to list
// @route   POST /api/reading-lists/:id/books
const addBook = asyncHandler(async (req, res) => {
  const { bookId } = req.body;
  if (!bookId) throw new ApiError(400, 'Book ID is required');

  const list = await ReadingList.findOne({ _id: req.params.id, user: req.user.id });
  if (!list) throw new ApiError(404, 'Reading list not found');

  if (list.books.some((b) => b.toString() === bookId)) {
    throw new ApiError(400, 'Book already in this list');
  }

  if (list.books.length >= 50) {
    throw new ApiError(400, 'Maximum 50 books per list');
  }

  list.books.push(bookId);
  await list.save();

  res.status(200).json(new ApiResponse(200, { list }, 'Book added to list'));
});

// @desc    Remove book from list
// @route   DELETE /api/reading-lists/:id/books/:bookId
const removeBook = asyncHandler(async (req, res) => {
  const list = await ReadingList.findOne({ _id: req.params.id, user: req.user.id });
  if (!list) throw new ApiError(404, 'Reading list not found');

  list.books = list.books.filter((b) => b.toString() !== req.params.bookId);
  await list.save();

  res.status(200).json(new ApiResponse(200, { list }, 'Book removed from list'));
});

// @desc    View public reading list
// @route   GET /api/reading-lists/public/:slug
const getPublicList = asyncHandler(async (req, res) => {
  const list = await ReadingList.findOne({ slug: req.params.slug, isPublic: true })
    .populate('books', 'title author coverImage slug price isFree averageRating')
    .populate('user', 'name');

  if (!list) throw new ApiError(404, 'Reading list not found');

  res.status(200).json(new ApiResponse(200, { list }));
});

module.exports = { getMyLists, createList, updateList, deleteList, addBook, removeBook, getPublicList };
