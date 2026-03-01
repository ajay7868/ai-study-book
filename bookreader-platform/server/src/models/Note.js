const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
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
    content: {
      type: String,
      required: [true, 'Note content is required'],
      maxlength: [2000, 'Note cannot exceed 2000 characters'],
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

noteSchema.index({ user: 1, book: 1, pageNumber: 1 });
noteSchema.index({ user: 1, book: 1 });

module.exports = mongoose.model('Note', noteSchema);
