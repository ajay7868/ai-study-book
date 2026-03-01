const mongoose = require('mongoose');

const readingSessionSchema = new mongoose.Schema(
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
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    pagesViewed: [{
      type: Number,
    }],
  },
  { timestamps: true }
);

readingSessionSchema.index({ user: 1, createdAt: -1 });
readingSessionSchema.index({ user: 1, book: 1 });

module.exports = mongoose.model('ReadingSession', readingSessionSchema);
