const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { comparePasswordWithLegacy } = require('../utils/passwordCompare');

const adminSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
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
    role: {
      type: String,
      enum: ['admin', 'superadmin'],
      default: 'admin',
    },
  },
  { timestamps: true }
);

const { BCRYPT_ROUNDS } = require('../utils/constants');

// Hash password before saving
adminSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
});

// Compare password method
adminSchema.methods.comparePassword = async function (candidatePassword) {
  return comparePasswordWithLegacy(candidatePassword, this.password);
};

module.exports = mongoose.model('Admin', adminSchema);
