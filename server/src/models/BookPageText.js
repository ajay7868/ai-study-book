const mongoose = require('mongoose');

const bookPageTextSchema = new mongoose.Schema(
  {
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
      index: true,
    },
    bookVersion: {
      type: Number,
      default: 1,
      index: true,
    },
    pageNumber: {
      type: Number,
      required: true,
      min: 1,
      index: true,
    },
    text: {
      type: String,
      default: '',
    },
    language: {
      type: String,
      default: 'en',
      trim: true,
      maxlength: 16,
    },
    visibility: {
      type: String,
      enum: ['public_free', 'public_paid', 'private'],
      default: 'public_free',
      index: true,
    },
    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      default: null,
      index: true,
    },
    isOcr: {
      type: Boolean,
      default: false,
    },
    ocrConfidence: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
);

bookPageTextSchema.index({ book: 1, bookVersion: 1, pageNumber: 1 }, { unique: true });
bookPageTextSchema.index({ text: 'text' });

module.exports = mongoose.model('BookPageText', bookPageTextSchema);
