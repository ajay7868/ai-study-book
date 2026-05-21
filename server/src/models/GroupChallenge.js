const mongoose = require('mongoose');

const groupChallengeSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudyGroup',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: [180, 'Title cannot exceed 180 characters'],
    },
    metric: {
      type: String,
      enum: ['pages_read'],
      default: 'pages_read',
    },
    target: {
      type: Number,
      required: true,
      min: 1,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

groupChallengeSchema.index({ group: 1, isActive: 1, createdAt: -1 });

module.exports = mongoose.model('GroupChallenge', groupChallengeSchema);
