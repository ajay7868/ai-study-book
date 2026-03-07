const mongoose = require('mongoose');

const authorQASchema = new mongoose.Schema(
  {
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    question: {
      type: String,
      required: [true, 'Question is required'],
      maxlength: [1000, 'Question cannot exceed 1000 characters'],
      trim: true,
    },
    answer: {
      type: String,
      default: '',
      maxlength: [2000, 'Answer cannot exceed 2000 characters'],
    },
    answeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      default: null,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
    upvotes: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    }],
    status: {
      type: String,
      enum: ['pending', 'answered', 'closed'],
      default: 'pending',
    },
    replies: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor' },
      content: {
        type: String,
        maxlength: [1000, 'Reply cannot exceed 1000 characters'],
      },
      createdAt: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true }
);

authorQASchema.index({ book: 1, createdAt: -1 });
authorQASchema.index({ status: 1 });

module.exports = mongoose.model('AuthorQA', authorQASchema);
