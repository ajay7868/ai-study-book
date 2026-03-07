const mongoose = require('mongoose');

const promotionSchema = new mongoose.Schema(
  {
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
    },
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    type: {
      type: String,
      enum: ['percentage', 'fixed_amount'],
      required: true,
    },
    value: {
      type: Number,
      required: true,
      min: [0, 'Discount value must be positive'],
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
    maxUses: {
      type: Number,
      default: 0, // 0 = unlimited
      min: [0, 'maxUses cannot be negative'],
    },
    currentUses: {
      type: Number,
      default: 0,
      min: 0,
    },
    title: {
      type: String,
      default: '',
      maxlength: [100, 'Title cannot exceed 100 characters'],
      trim: true,
    },
  },
  { timestamps: true }
);

promotionSchema.index({ vendor: 1 });
promotionSchema.index({ book: 1, isActive: 1, startDate: 1, endDate: 1 });

module.exports = mongoose.model('Promotion', promotionSchema);
