const Flashcard = require('../models/Flashcard');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Create a flashcard
// @route   POST /api/flashcards/:bookId
const createFlashcard = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { chapter, front, back, difficulty, tags } = req.body;

  if (!chapter || !front || !back) {
    throw new ApiError(400, 'Chapter, front, and back content are required');
  }

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const flashcard = await Flashcard.create({
    user: req.user.id,
    book: bookId,
    chapter,
    front,
    back,
    difficulty: difficulty || 'medium',
    tags: tags || [],
  });

  res.status(201).json(new ApiResponse(201, { flashcard }, 'Flashcard created'));
});

// @desc    Get flashcards for a book (user's own)
// @route   GET /api/flashcards/:bookId
const getFlashcards = asyncHandler(async (req, res) => {
  const { chapter } = req.query;

  let filter = { user: req.user.id, book: req.params.bookId };
  if (chapter) {
    filter.chapter = parseInt(chapter);
  }

  const flashcards = await Flashcard.find(filter).sort({ chapter: 1, createdAt: -1 });
  res.status(200).json(new ApiResponse(200, { flashcards }));
});

// @desc    Get a single flashcard
// @route   GET /api/flashcards/:id
const getFlashcard = asyncHandler(async (req, res) => {
  const flashcard = await Flashcard.findById(req.params.id)
    .populate('user', 'name phone')
    .populate('book', 'title slug');

  if (!flashcard) {
    throw new ApiError(404, 'Flashcard not found');
  }

  // Increment views
  await Flashcard.updateOne({ _id: req.params.id }, { $inc: { views: 1 } });

  res.status(200).json(new ApiResponse(200, { flashcard }));
});

// @desc    Update a flashcard
// @route   PUT /api/flashcards/:id
const updateFlashcard = asyncHandler(async (req, res) => {
  const { front, back, difficulty, tags } = req.body;

  const update = {};
  if (front) update.front = front;
  if (back) update.back = back;
  if (difficulty) update.difficulty = difficulty;
  if (tags) update.tags = tags;

  const flashcard = await Flashcard.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    update,
    { returnDocument: 'after', runValidators: true }
  );

  if (!flashcard) {
    throw new ApiError(404, 'Flashcard not found');
  }

  res.status(200).json(new ApiResponse(200, { flashcard }, 'Flashcard updated'));
});

// @desc    Delete a flashcard
// @route   DELETE /api/flashcards/:id
const deleteFlashcard = asyncHandler(async (req, res) => {
  const flashcard = await Flashcard.findOneAndDelete({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!flashcard) {
    throw new ApiError(404, 'Flashcard not found');
  }

  res.status(200).json(new ApiResponse(200, null, 'Flashcard deleted'));
});

// @desc    Update flashcard visibility
// @route   PUT /api/flashcards/:id/visibility
const updateFlashcardVisibility = asyncHandler(async (req, res) => {
  const { visibleTo, sharedWith } = req.body;

  if (!['private', 'study-group', 'public'].includes(visibleTo)) {
    throw new ApiError(400, 'Invalid visibility setting');
  }

  const update = {
    visibleTo,
    isShared: visibleTo !== 'private',
    sharedWith: visibleTo === 'study-group' ? sharedWith || [] : [],
  };

  const flashcard = await Flashcard.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    update,
    { returnDocument: 'after' }
  );

  if (!flashcard) throw new ApiError(404, 'Flashcard not found');

  res.status(200).json(new ApiResponse(200, { flashcard }, 'Flashcard visibility updated'));
});

// @desc    Upvote a flashcard
// @route   POST /api/flashcards/:id/upvote
const upvoteFlashcard = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const flashcard = await Flashcard.findById(req.params.id);

  if (!flashcard) throw new ApiError(404, 'Flashcard not found');

  const alreadyUpvoted = flashcard.upvotes.users.includes(userId);

  let updated;
  if (alreadyUpvoted) {
    updated = await Flashcard.findByIdAndUpdate(
      req.params.id,
      {
        $pull: { 'upvotes.users': userId },
        $inc: { 'upvotes.count': -1 },
      },
      { new: true }
    );
  } else {
    updated = await Flashcard.findByIdAndUpdate(
      req.params.id,
      {
        $push: { 'upvotes.users': userId },
        $inc: { 'upvotes.count': 1 },
      },
      { new: true }
    );
  }

  res.status(200).json(new ApiResponse(200, { flashcard: updated }, 'Vote updated'));
});

// @desc    Get shared flashcards library
// @route   GET /api/flashcards/library/shared
const getSharedFlashcardsLibrary = asyncHandler(async (req, res) => {
  const { book, chapter, difficulty, sort = 'recent', page = 1, limit = 20 } = req.query;

  let filter = {
    isShared: true,
    $or: [
      { visibleTo: 'public' },
      { visibleTo: 'study-group' },
    ],
  };

  if (book) filter.book = book;
  if (chapter) filter.chapter = parseInt(chapter);
  if (difficulty) filter.difficulty = difficulty;

  let sortObj = { createdAt: -1 };
  if (sort === 'trending') {
    sortObj = { 'upvotes.count': -1, createdAt: -1 };
  } else if (sort === 'popular') {
    sortObj = { views: -1, 'upvotes.count': -1 };
  }

  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const [flashcards, total] = await Promise.all([
    Flashcard.find(filter)
      .populate('user', 'name phone')
      .populate('book', 'title slug')
      .sort(sortObj)
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Flashcard.countDocuments(filter),
  ]);

  // Increment views
  await Flashcard.updateMany(
    { _id: { $in: flashcards.map(f => f._id) } },
    { $inc: { views: 1 } }
  );

  res.status(200).json(new ApiResponse(200, {
    flashcards,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

module.exports = {
  createFlashcard,
  getFlashcards,
  getFlashcard,
  updateFlashcard,
  deleteFlashcard,
  updateFlashcardVisibility,
  upvoteFlashcard,
  getSharedFlashcardsLibrary,
};
