const Note = require('../models/Note');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { awardPoints } = require('../services/loyaltyService');

// @desc    Create a note
// @route   POST /api/notes/:bookId
const createNote = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { pageNumber, content } = req.body;

  if (!pageNumber || !content) {
    throw new ApiError(400, 'Page number and content are required');
  }

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const note = await Note.create({
    user: req.user.id,
    book: bookId,
    pageNumber,
    content,
  });
  await awardPoints({
    userId: req.user.id,
    source: 'note_created',
    metadata: { bookId, pageNumber },
  });

  res.status(201).json(new ApiResponse(201, { note }, 'Note created'));
});

// @desc    Get notes for a book (optionally filter by page)
// @route   GET /api/notes/:bookId
const getNotes = asyncHandler(async (req, res) => {
  const filter = { user: req.user.id, book: req.params.bookId };
  if (req.query.page) {
    filter.pageNumber = parseInt(req.query.page);
  }

  const notes = await Note.find(filter).sort({ pageNumber: 1, createdAt: -1 });
  res.status(200).json(new ApiResponse(200, { notes }));
});

// @desc    Update a note
// @route   PUT /api/notes/:id
const updateNote = asyncHandler(async (req, res) => {
  const { content } = req.body;

  const note = await Note.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    { content },
    { returnDocument: 'after', runValidators: true }
  );

  if (!note) {
    throw new ApiError(404, 'Note not found');
  }

  res.status(200).json(new ApiResponse(200, { note }, 'Note updated'));
});

// @desc    Delete a note
// @route   DELETE /api/notes/:id
const deleteNote = asyncHandler(async (req, res) => {
  const note = await Note.findOneAndDelete({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!note) {
    throw new ApiError(404, 'Note not found');
  }

  res.status(200).json(new ApiResponse(200, null, 'Note deleted'));
});

// @desc    Toggle note public/private
// @route   PUT /api/notes/:id/share
const toggleNoteShare = asyncHandler(async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, user: req.user.id });
  if (!note) throw new ApiError(404, 'Note not found');

  note.isPublic = !note.isPublic;
  await note.save();

  res.status(200).json(new ApiResponse(200, { isPublic: note.isPublic }, note.isPublic ? 'Note shared publicly' : 'Note made private'));
});

// @desc    Get public notes for a book
// @route   GET /api/notes/:bookId/public
const getPublicNotes = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = { book: req.params.bookId, isPublic: true };

  const [notes, total] = await Promise.all([
    Note.find(filter)
      .populate('user', 'name')
      .sort({ pageNumber: 1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Note.countDocuments(filter),
  ]);

  res.status(200).json(new ApiResponse(200, {
    notes,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

// @desc    Share a note with visibility setting
// @route   PUT /api/notes/:id/visibility
const updateNoteVisibility = asyncHandler(async (req, res) => {
  const { visibleTo, sharedWith } = req.body; // visibleTo: 'private' | 'study-group' | 'public'

  if (!['private', 'study-group', 'public'].includes(visibleTo)) {
    throw new ApiError(400, 'Invalid visibility setting');
  }

  const update = {
    visibleTo,
    isShared: visibleTo !== 'private',
    sharedWith: visibleTo === 'study-group' ? sharedWith || [] : [],
  };

  const note = await Note.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    update,
    { returnDocument: 'after' }
  );

  if (!note) throw new ApiError(404, 'Note not found');

  res.status(200).json(new ApiResponse(200, { note }, 'Note visibility updated'));
});

// @desc    Upvote a note
// @route   POST /api/notes/:id/upvote
const upvoteNote = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const note = await Note.findById(req.params.id);

  if (!note) throw new ApiError(404, 'Note not found');
  
  // Check if user already upvoted
  const alreadyUpvoted = note.upvotes.users.includes(userId);

  let updated;
  if (alreadyUpvoted) {
    updated = await Note.findByIdAndUpdate(
      req.params.id,
      {
        $pull: { 'upvotes.users': userId },
        $inc: { 'upvotes.count': -1 },
      },
      { new: true }
    );
  } else {
    updated = await Note.findByIdAndUpdate(
      req.params.id,
      {
        $push: { 'upvotes.users': userId },
        $inc: { 'upvotes.count': 1 },
      },
      { new: true }
    );
  }

  res.status(200).json(new ApiResponse(200, { note: updated }, 'Vote updated'));
});

// @desc    Get shared notes library
// @route   GET /api/notes/library/shared
const getSharedNotesLibrary = asyncHandler(async (req, res) => {
  const { book, sort = 'recent', page = 1, limit = 20 } = req.query;

  let filter = {
    isShared: true,
    $or: [
      { visibleTo: 'public' },
      { visibleTo: 'study-group' }, // Show study group notes too
    ],
  };

  if (book) {
    filter.book = book;
  }

  let sortObj = { createdAt: -1 };
  if (sort === 'trending') {
    sortObj = { 'upvotes.count': -1, createdAt: -1 };
  } else if (sort === 'popular') {
    sortObj = { views: -1, 'upvotes.count': -1 };
  }

  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const [notes, total] = await Promise.all([
    Note.find(filter)
      .populate('user', 'name phone')
      .populate('book', 'title slug')
      .sort(sortObj)
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Note.countDocuments(filter),
  ]);

  // Increment views
  await Note.updateMany(
    { _id: { $in: notes.map(n => n._id) } },
    { $inc: { views: 1 } }
  );

  res.status(200).json(new ApiResponse(200, {
    notes,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

module.exports = {
  createNote,
  getNotes,
  updateNote,
  deleteNote,
  toggleNoteShare,
  getPublicNotes,
  updateNoteVisibility,
  upvoteNote,
  getSharedNotesLibrary,
};
