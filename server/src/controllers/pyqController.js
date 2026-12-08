const Book = require('../models/Book');
const PageExamTag = require('../models/PageExamTag');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { findBookBySlugOrId } = require('../utils/findBook');
const { assertCanAccessBookPage } = require('../utils/bookAccess');

const displayLabel = (tag) => {
  const text = String(tag.label || '').trim();
  if (/^pyq\b/i.test(text)) return text;
  return `PYQ ${tag.year} ${text}`;
};

const ownsBook = (book, owner) => {
  if (!owner) return false;
  if (owner.role === 'vendor') return String(book.vendor || '') === String(owner.id);
  if (owner.role === 'teacher') return String(book.teacher || '') === String(owner.id);
  return false;
};

const addPyqTag = asyncHandler(async (req, res) => {
  const pageNumber = Number(req.body.pageNumber);
  const year = Number(req.body.year);
  const label = String(req.body.label || '').trim();

  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    throw new ApiError(400, 'A valid page number is required');
  }
  if (!Number.isInteger(year) || year < 1990 || year > 2100) {
    throw new ApiError(400, 'Year must be between 1990 and 2100');
  }
  if (!label || label.length > 40) {
    throw new ApiError(400, 'Label must be 1 to 40 characters');
  }

  const book = await Book.findById(req.params.id).select('vendor teacher totalPages');
  if (!book) throw new ApiError(404, 'Book not found');
  if (!ownsBook(book, req.user)) throw new ApiError(403, 'You do not own this book');
  if (pageNumber > (book.totalPages || 0)) {
    throw new ApiError(400, 'Page is out of range');
  }

  const tag = await PageExamTag.create({
    book: book._id,
    pageNumber,
    year,
    label,
    createdBy: req.user.id,
    ownerRole: req.user.role,
  });

  res.status(201).json(new ApiResponse(201, {
    tag: { pageNumber: tag.pageNumber, year: tag.year, label: displayLabel(tag) },
  }, 'Tag saved'));
});

const getPagePyq = asyncHandler(async (req, res) => {
  const pageNumber = parseInt(req.params.pageNum, 10);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    throw new ApiError(400, 'Invalid page number');
  }

  const book = await findBookBySlugOrId(
    req.params.bookId,
    'title totalPages previewPages isFree isPublished visibility university'
  );
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');
  if (pageNumber > book.totalPages) {
    throw new ApiError(400, 'Page is out of range');
  }

  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber,
    errorMessage: 'Access to this page is restricted',
  });

  const tags = await PageExamTag.find({ book: book._id, pageNumber }).select('year label').lean();
  res.status(200).json(new ApiResponse(200, {
    pageNumber,
    count: tags.length,
    labels: tags.map(displayLabel),
  }));
});

module.exports = { addPyqTag, getPagePyq };
