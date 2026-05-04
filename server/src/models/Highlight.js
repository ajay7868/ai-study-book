const mongoose = require('mongoose');

const highlightSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    pageNumber: {
      type: Number,
      required: [true, 'Page number is required'],
      min: [1, 'Page must be at least 1'],
    },
    region: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      width: { type: Number, required: true },
      height: { type: Number, required: true },
    },
    color: {
      type: String,
      enum: ['yellow', 'green', 'blue', 'pink', 'orange'],
      default: 'yellow',
    },
    note: {
      type: String,
      default: '',
      maxlength: [500, 'Highlight note cannot exceed 500 characters'],
    },
  },
  { timestamps: true }
);

highlightSchema.index({ user: 1, book: 1, pageNumber: 1 });

module.exports = mongoose.model('Highlight', highlightSchema);
