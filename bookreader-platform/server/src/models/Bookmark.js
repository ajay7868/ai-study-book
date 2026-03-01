const mongoose = require('mongoose');

const bookmarkSchema = new mongoose.Schema(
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
    label: {
      type: String,
      default: '',
      maxlength: [200, 'Label cannot exceed 200 characters'],
    },
  },
  { timestamps: true }
);

bookmarkSchema.index({ user: 1, book: 1, pageNumber: 1 }, { unique: true });
bookmarkSchema.index({ user: 1, book: 1 });

module.exports = mongoose.model('Bookmark', bookmarkSchema);
