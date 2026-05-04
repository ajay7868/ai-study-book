const mongoose = require('mongoose');

const referralSchema = new mongoose.Schema(
  {
    referrer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    referee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'rewarded'],
      default: 'pending',
    },
    rewardType: {
      type: String,
      enum: ['discount', 'free_book', 'subscription_days'],
      default: 'discount',
    },
    rewardValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    rewardedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

referralSchema.index({ referrer: 1 });
referralSchema.index({ referee: 1 }, { unique: true });

module.exports = mongoose.model('Referral', referralSchema);
