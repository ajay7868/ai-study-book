const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { comparePasswordWithLegacy } = require('../utils/passwordCompare');

const teacherSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Valid email required'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: [true, 'University is required'],
    },
    department: {
      type: String,
      default: '',
      trim: true,
    },
    designation: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'removed'],
      default: 'active',
    },
    invitedAt: {
      type: Date,
      default: Date.now,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    inviteToken: {
      type: String,
      default: null,
    },
    inviteTokenExpires: {
      type: Date,
      default: null,
    },
    totalBooks: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const { BCRYPT_ROUNDS } = require('../utils/constants');

teacherSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
});

teacherSchema.methods.comparePassword = async function (candidate) {
  return comparePasswordWithLegacy(candidate, this.password);
};

teacherSchema.index({ university: 1, status: 1 });

module.exports = mongoose.model('Teacher', teacherSchema);
