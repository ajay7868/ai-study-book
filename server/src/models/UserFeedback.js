const mongoose = require('mongoose');

const userFeedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    category: {
      type: String,
      enum: ['bug', 'idea', 'ui', 'other'],
      default: 'other',
    },
    message: {
      type: String,
      required: true,
      minlength: 5,
      maxlength: 1200,
      trim: true,
    },
    path: {
      type: String,
      default: '',
      maxlength: 300,
      trim: true,
    },
    userAgent: {
      type: String,
      default: '',
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['new', 'reviewed'],
      default: 'new',
      index: true,
    },
  },
  { timestamps: true }
);

userFeedbackSchema.index({ createdAt: -1 });

module.exports = mongoose.model('UserFeedback', userFeedbackSchema);
