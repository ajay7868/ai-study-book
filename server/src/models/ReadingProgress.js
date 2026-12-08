const mongoose = require('mongoose');

const readingProgressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    lastPageRead: {
      type: Number,
      required: [true, 'Page number is required'],
      min: [1, 'Page must be at least 1'],
    },
    totalPagesRead: {
      type: Number,
      default: 0,
    },
    pagesVisited: {
      type: [Number],
      default: [],
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    lastReadAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

readingProgressSchema.index({ user: 1, book: 1 }, { unique: true });
readingProgressSchema.index({ user: 1, lastReadAt: -1 });

module.exports = mongoose.model('ReadingProgress', readingProgressSchema);
