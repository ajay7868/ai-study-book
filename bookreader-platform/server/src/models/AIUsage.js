const mongoose = require('mongoose');

const aiUsageSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String, // YYYY-MM-DD format for easy daily grouping
      required: true,
    },
    requestCount: {
      type: Number,
      default: 0,
    },
    // Track by feature for analytics
    breakdown: {
      ask: { type: Number, default: 0 },
      summarize: { type: Number, default: 0 },
      quiz: { type: Number, default: 0 },
      flashcards: { type: Number, default: 0 },
      explain: { type: Number, default: 0 },
      translate: { type: Number, default: 0 },
      define: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

// One record per user per day
aiUsageSchema.index({ user: 1, date: 1 }, { unique: true });

// Auto-cleanup: remove records older than 90 days
aiUsageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

module.exports = mongoose.model('AIUsage', aiUsageSchema);
