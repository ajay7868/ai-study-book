const mongoose = require('mongoose');

const vendorPayoutSchema = new mongoose.Schema(
  {
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
    },
    amount: {
      type: Number,
      required: true, // In paise
    },
    period: {
      from: { type: Date, required: true },
      to: { type: Date, required: true },
    },
    ordersCount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'failed'],
      default: 'pending',
    },
    transactionId: {
      type: String,
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

vendorPayoutSchema.index({ vendor: 1, status: 1 });

module.exports = mongoose.model('VendorPayout', vendorPayoutSchema);
