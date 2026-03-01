const mongoose = require('mongoose');

const studyGroupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      joinedAt: { type: Date, default: Date.now },
      role: { type: String, enum: ['admin', 'member'], default: 'member' },
    }],
    maxMembers: {
      type: Number,
      default: 50,
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    inviteCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    currentlyReading: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      default: null,
    },
  },
  { timestamps: true }
);

studyGroupSchema.index({ creator: 1 });
studyGroupSchema.index({ 'members.user': 1 });
studyGroupSchema.index({ isPublic: 1 });

module.exports = mongoose.model('StudyGroup', studyGroupSchema);
