const mongoose = require('mongoose');
const RevisionItem = require('../models/RevisionItem');
const UserPreferences = require('../models/UserPreferences');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { findBookBySlugOrId } = require('../utils/findBook');
const { listOpenRevisions } = require('../services/revisionQueue');
const { loadRevisionPlan } = require('../services/revisionPlan');

const savedPagePayload = (book, pageNumber) => ({
  bookId: book._id,
  title: book.title,
  slug: book.slug,
  pageNumber,
  pageEnd: pageNumber,
  // Books have no chapter ranges, so this save is the current page only.
  label: 'page',
  readHref: `/read/${book.slug}?page=${pageNumber}`,
});

const getRevisionPlan = asyncHandler(async (req, res) => {
  const plan = await loadRevisionPlan(req.user);
  res.status(200).json(new ApiResponse(200, plan, 'Revision plan'));
});

const getRevisionQueue = asyncHandler(async (req, res) => {
  const items = await listOpenRevisions(req.user.id, {
    bookId: req.query.bookId,
    pageNumber: req.query.pageNumber,
  });
  res.status(200).json(new ApiResponse(200, { items }, 'Revision queue'));
});

const clearRevision = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new ApiError(400, 'Invalid revision id');
  }

  const item = await RevisionItem.findOne({ _id: req.params.id, user: req.user.id });
  if (!item) throw new ApiError(404, 'Revision item not found');

  if (!item.clearedAt) {
    item.clearedAt = new Date();
    await item.save();
  }

  res.status(200).json(new ApiResponse(200, {
    id: item._id,
    clearedAt: item.clearedAt,
  }, 'Marked revised'));
});

const savePageForOffline = asyncHandler(async (req, res) => {
  const pageNumber = Number(req.body.pageNumber);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    throw new ApiError(400, 'Valid page number is required');
  }
  if (!req.body.bookId) throw new ApiError(400, 'Book id is required');

  const book = await findBookBySlugOrId(req.body.bookId, 'title slug totalPages isPublished');
  if (!book || !book.isPublished) throw new ApiError(404, 'Book not found');
  if (pageNumber > (book.totalPages || 0)) {
    throw new ApiError(400, 'Page is outside this book');
  }

  await UserPreferences.findOneAndUpdate(
    { user: req.user.id },
    { $set: { savedPageBook: book._id, savedPageNumber: pageNumber } },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  res.status(200).json(new ApiResponse(200, {
    savedPage: savedPagePayload(book, pageNumber),
  }, 'Page saved'));
});

module.exports = {
  getRevisionQueue,
  getRevisionPlan,
  clearRevision,
  savePageForOffline,
  savedPagePayload,
};
