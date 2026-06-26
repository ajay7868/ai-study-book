const mongoose = require('mongoose');

const flashcardSchema = new mongoose.Schema(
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
    chapter: {
      type: Number,
      required: true,
      min: 1,
    },
    front: {
      type: String,
      required: [true, 'Front side (question) is required'],
      maxlength: [500, 'Front cannot exceed 500 characters'],
    },
    back: {
      type: String,
      required: [true, 'Back side (answer) is required'],
      maxlength: [1000, 'Back cannot exceed 1000 characters'],
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    // Sharing & community features
    isShared: {
      type: Boolean,
      default: false,
    },
    visibleTo: {
      type: String,
      enum: ['private', 'study-group', 'public'],
      default: 'private',
    },
    sharedWith: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'StudyGroup',
      },
    ],
    upvotes: {
      count: { type: Number, default: 0 },
      users: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
    },
    views: {
      type: Number,
      default: 0,
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
  },
  { timestamps: true }
);

flashcardSchema.index({ user: 1, book: 1, chapter: 1 });
flashcardSchema.index({ isShared: 1, visibleTo: 1, 'upvotes.count': -1 });

module.exports = mongoose.model('Flashcard', flashcardSchema);
