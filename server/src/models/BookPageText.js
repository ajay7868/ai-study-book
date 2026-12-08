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
    textItems: {
      type: [{
        str: { type: String, default: '' },
        x: Number,
        y: Number,
        w: Number,
        h: Number,
      }],
      default: undefined,
    },
    textItemsReady: {
      type: Boolean,
      default: false,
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
// MongoDB reads a doc's `language` field as its text-index language by default and
// rejects inserts for codes it can't stem (hi, mr, bn, ta, ...). Point the override at
// a field that never exists and index every page without stemming or stop words.
// Existing deployments: see services/textIndexService.js (runs on startup).
bookPageTextSchema.index(
  { text: 'text' },
  { default_language: 'none', language_override: 'textIndexLanguage' }
);

module.exports = mongoose.model('BookPageText', bookPageTextSchema);
