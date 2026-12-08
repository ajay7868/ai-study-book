const mongoose = require('mongoose');

const quizPassSchema = new mongoose.Schema(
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
    at: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

quizPassSchema.index({ user: 1, book: 1, pageNumber: 1, at: 1 });

module.exports = mongoose.model('QuizPass', quizPassSchema);
