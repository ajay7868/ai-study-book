const mongoose = require('mongoose');
const crypto = require('crypto');

const universityInviteCodeSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Invite code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: [true, 'University is required'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
    },
    label: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Max 100 characters'],
    },
    maxUses: {
      type: Number,
      default: 0, // 0 = unlimited
      min: 0,
    },
    usedCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    expiresAt: {
      type: Date,
      default: null, // null = never expires
    },
  },
  { timestamps: true }
);

universityInviteCodeSchema.index({ university: 1 });

universityInviteCodeSchema.statics.generateCode = function () {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
};

module.exports = mongoose.model('UniversityInviteCode', universityInviteCodeSchema);
