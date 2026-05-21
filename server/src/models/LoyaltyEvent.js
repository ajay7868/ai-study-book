const mongoose = require('mongoose');

const loyaltyEventSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: [
        'reading_minutes',
        'note_created',
        'bookmark_created',
        'highlight_created',
        'challenge_completed',
        'quiz_correct_answer',
        'manual_adjustment',
      ],
      required: true,
    },
    points: {
      type: Number,
      required: true,
      min: 1,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

loyaltyEventSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('LoyaltyEvent', loyaltyEventSchema);
