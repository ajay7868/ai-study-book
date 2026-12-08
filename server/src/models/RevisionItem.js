const mongoose = require('mongoose');

const revisionItemSchema = new mongoose.Schema(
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
    pageNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    reason: {
      type: String,
      enum: ['quiz', 'doubt', 'unfinished'],
      required: true,
    },
    text: {
      type: String,
      required: true,
      maxlength: 500,
    },
    clearedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

revisionItemSchema.index({ user: 1, clearedAt: 1, createdAt: -1 });

module.exports = mongoose.model('RevisionItem', revisionItemSchema);
