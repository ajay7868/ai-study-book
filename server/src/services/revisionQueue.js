const mongoose = require('mongoose');
const RevisionItem = require('../models/RevisionItem');
const ApiError = require('../utils/ApiError');

const LIST_CAP = 5;

const enqueueRevision = async ({ userId, bookId, pageNumber, reason, text }) => {
  const page = Number(pageNumber);
  const note = String(text || '').trim().slice(0, 500);
  if (!note) return null;

  const existing = await RevisionItem.findOne({
    user: userId,
    book: bookId,
    pageNumber: page,
    reason,
    clearedAt: null,
  });
  if (existing) {
    existing.text = note;
    await existing.save();
    return existing;
  }

  return RevisionItem.create({
    user: userId,
    book: bookId,
    pageNumber: page,
    reason,
    text: note,
    clearedAt: null,
  });
};

const clearOpenForPage = async ({ userId, bookId, pageNumber }) => {
  await RevisionItem.updateMany(
    { user: userId, book: bookId, pageNumber, clearedAt: null },
    { $set: { clearedAt: new Date() } }
  );
};

const toQueueItem = (item) => {
  const book = item.book;
  if (!book || !book.slug) return null;
  return {
    id: item._id,
    bookId: book._id,
    title: book.title,
    slug: book.slug,
    pageNumber: item.pageNumber,
    reason: item.reason,
    text: item.text,
    createdAt: item.createdAt,
    readHref: `/read/${book.slug}?page=${item.pageNumber}`,
  };
};

const listOpenRevisions = async (userId, { bookId, pageNumber } = {}) => {
  const filter = { user: userId, clearedAt: null };
  if (bookId) {
    if (!mongoose.isValidObjectId(bookId)) throw new ApiError(400, 'Invalid book id');
    filter.book = bookId;
  }
  if (pageNumber !== undefined && pageNumber !== null && pageNumber !== '') {
    const page = Number(pageNumber);
    if (!Number.isInteger(page) || page < 1) throw new ApiError(400, 'Invalid page number');
    filter.pageNumber = page;
  }

  const items = await RevisionItem.find(filter)
    .populate('book', 'title slug')
    .sort({ createdAt: -1 })
    .limit(LIST_CAP);

  return items.map(toQueueItem).filter(Boolean);
};

const daysUntilExam = (examDate, now = new Date()) => {
  if (!examDate) return null;
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const utcDay = (date) => {
    const [year, month, day] = fmt.format(date).split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((utcDay(new Date(examDate)) - utcDay(now)) / 86400000);
};

module.exports = {
  enqueueRevision,
  clearOpenForPage,
  listOpenRevisions,
  daysUntilExam,
};
