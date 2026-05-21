const Highlight = require('../models/Highlight');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { awardPoints } = require('../services/loyaltyService');

// @desc    Create a highlight
// @route   POST /api/highlights/:bookId
const createHighlight = asyncHandler(async (req, res) => {
  const { bookId } = req.params;
  const { pageNumber, region, color, note } = req.body;

  if (!pageNumber || !region) {
    throw new ApiError(400, 'Page number and region are required');
  }

  const book = await Book.findById(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  const highlight = await Highlight.create({
    user: req.user.id,
    book: bookId,
    pageNumber,
    region,
    color: color || 'yellow',
    note: note || '',
  });
  await awardPoints({
    userId: req.user.id,
    source: 'highlight_created',
    metadata: { bookId, pageNumber },
  });

  res.status(201).json(new ApiResponse(201, { highlight }, 'Highlight created'));
});

// @desc    Get highlights for a book (optionally filter by page)
// @route   GET /api/highlights/:bookId
const getHighlights = asyncHandler(async (req, res) => {
  const filter = { user: req.user.id, book: req.params.bookId };
  if (req.query.page) {
    filter.pageNumber = parseInt(req.query.page);
  }

  const highlights = await Highlight.find(filter).sort({ pageNumber: 1, createdAt: 1 });
  res.status(200).json(new ApiResponse(200, { highlights }));
});

// @desc    Update a highlight
// @route   PUT /api/highlights/:id
const updateHighlight = asyncHandler(async (req, res) => {
  const { color, note } = req.body;
  const update = {};
  if (color) update.color = color;
  if (note !== undefined) update.note = note;

  const highlight = await Highlight.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    update,
    { returnDocument: 'after', runValidators: true }
  );

  if (!highlight) {
    throw new ApiError(404, 'Highlight not found');
  }

  res.status(200).json(new ApiResponse(200, { highlight }, 'Highlight updated'));
});

// @desc    Delete a highlight
// @route   DELETE /api/highlights/:id
const deleteHighlight = asyncHandler(async (req, res) => {
  const highlight = await Highlight.findOneAndDelete({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!highlight) {
    throw new ApiError(404, 'Highlight not found');
  }

  res.status(200).json(new ApiResponse(200, null, 'Highlight deleted'));
});

module.exports = { createHighlight, getHighlights, updateHighlight, deleteHighlight };
