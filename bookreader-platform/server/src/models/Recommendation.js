const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    books: [{
      book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book' },
      reason: { type: String, default: '' },
      score: { type: Number, default: 0 },
    }],
    basedOn: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
    }],
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h TTL
    },
  },
  { timestamps: true }
);

recommendationSchema.index({ user: 1 });
recommendationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Recommendation', recommendationSchema);
