const mongoose = require('mongoose');

const aiQuizSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
      index: true,
    },
    pageNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    questions: [
      {
        question: { type: String, required: true },
        options: [{ type: String, required: true }],
        correctAnswer: { type: Number, required: true, min: 0 },
        explanation: { type: String, default: '' },
      },
    ],
    submittedAt: {
      type: Date,
      default: null,
      index: true,
    },
    score: {
      correctCount: { type: Number, default: 0 },
      totalQuestions: { type: Number, default: 0 },
      pointsAwarded: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

aiQuizSessionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('AIQuizSession', aiQuizSessionSchema);
