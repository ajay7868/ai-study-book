const mongoose = require('mongoose');

const blockedUserSchema = new mongoose.Schema(
  {
    identifier: {
      type: String,
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['ip', 'user'],
      required: true,
    },
    reason: {
      type: String,
      default: 'Rate limit exceeded',
    },
    violations: {
      type: Number,
      default: 1,
    },
    blockedUntil: {
      type: Date,
      required: true,
    },
    permanent: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

blockedUserSchema.index({ identifier: 1, type: 1 }, { unique: true });
blockedUserSchema.index({ blockedUntil: 1 });

module.exports = mongoose.model('BlockedUser', blockedUserSchema);
