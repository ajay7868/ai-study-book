const mongoose = require('mongoose');

/**
 * ChapterForum Model
 * Stores discussion threads and comments for each book chapter
 */
const chapterForumSchema = new mongoose.Schema(
  {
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
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: [2000, 'Content cannot exceed 2000 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isAnswered: {
      type: Boolean,
      default: false,
    },
    acceptedAnswer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChapterForum',
      default: null,
    },
    parentThread: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChapterForum',
      default: null, // null = top-level thread; populated = reply to thread
    },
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
    status: {
      type: String,
      enum: ['active', 'reported', 'resolved', 'deleted'],
      default: 'active',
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

// Indexes for efficient queries
chapterForumSchema.index({ book: 1, chapter: 1, status: 1 });
chapterForumSchema.index({ author: 1, createdAt: -1 });
chapterForumSchema.index({ parentThread: 1, status: 1 });
chapterForumSchema.index({ 'upvotes.count': -1, createdAt: -1 });

module.exports = mongoose.model('ChapterForum', chapterForumSchema);
