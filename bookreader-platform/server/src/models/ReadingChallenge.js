const mongoose = require('mongoose');

const readingChallengeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Challenge title is required'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
      trim: true,
    },
    type: {
      type: String,
      enum: ['books_count', 'pages_count', 'hours_count', 'streak_days'],
      required: true,
    },
    target: {
      type: Number,
      required: true,
      min: 1,
    },
    current: {
      type: Number,
      default: 0,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    booksCompleted: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
    }],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

readingChallengeSchema.index({ user: 1, isActive: 1 });

module.exports = mongoose.model('ReadingChallenge', readingChallengeSchema);
