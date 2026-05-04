const mongoose = require('mongoose');

const userUniversitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: [true, 'University is required'],
    },
    inviteCode: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UniversityInviteCode',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

userUniversitySchema.index({ user: 1, university: 1 }, { unique: true });
userUniversitySchema.index({ university: 1 });

module.exports = mongoose.model('UserUniversity', userUniversitySchema);
