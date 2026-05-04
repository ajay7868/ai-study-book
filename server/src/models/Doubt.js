const mongoose = require('mongoose');

const doubtSchema = new mongoose.Schema(
  {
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
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    question: {
      type: String,
      required: [true, 'Question is required'],
      maxlength: [500, 'Question cannot exceed 500 characters'],
    },
    aiAnswer: {
      type: String,
      default: '',
    },
    upvotes: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    }],
    isResolved: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

doubtSchema.index({ book: 1, pageNumber: 1 });
doubtSchema.index({ book: 1, pageNumber: 1, createdAt: -1 });

module.exports = mongoose.model('Doubt', doubtSchema);
