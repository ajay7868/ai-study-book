const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const vendorSchema = new mongoose.Schema(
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
      minlength: [6, 'Min 6 characters'],
      select: false,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [/^\+\d{10,15}$/, 'Phone must be in E.164 format (e.g., +919876543210)'],
    },
    // Business info
    businessName: {
      type: String,
      required: [true, 'Business/Publisher name is required'],
      trim: true,
    },
    businessType: {
      type: String,
      enum: ['publisher', 'author', 'institution', 'other'],
      default: 'author',
    },
    description: {
      type: String,
      default: '',
      maxlength: [1000, 'Max 1000 characters'],
    },
    website: {
      type: String,
      default: '',
    },
    // Bank details for payouts
    bankDetails: {
      accountName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      ifscCode: { type: String, default: '' },
      bankName: { type: String, default: '' },
      upiId: { type: String, default: '' },
    },
    // Status
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending',
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    // Commission
    commissionRate: {
      type: Number,
      default: 30, // Platform takes 30% by default
      min: 0,
      max: 100,
    },
    // Stats (denormalized for fast dashboard)
    totalBooks: {
      type: Number,
      default: 0,
    },
    totalSales: {
      type: Number,
      default: 0,
    },
    totalEarnings: {
      type: Number,
      default: 0, // In paise
    },
    totalPaidOut: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

vendorSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

vendorSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

vendorSchema.index({ status: 1 });
// email: unique already creates an index

module.exports = mongoose.model('Vendor', vendorSchema);
