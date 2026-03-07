const mongoose = require('mongoose');
const slugify = require('slugify');

const readingListSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'List title is required'],
      maxlength: [100, 'Title cannot exceed 100 characters'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    books: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
      }],
      validate: [arr => arr.length <= 50, 'A reading list cannot have more than 50 books'],
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    slug: {
      type: String,
      unique: true,
    },
    likesCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

readingListSchema.pre('validate', async function () {
  if (this.isModified('title') || !this.slug) {
    const baseSlug = slugify(this.title, { lower: true, strict: true });
    let slug = `${baseSlug}-${this.user.toString().slice(-4)}`;
    const Model = mongoose.model('ReadingList');
    const MAX_ATTEMPTS = 5;
    let counter = 0;
    while (counter < MAX_ATTEMPTS && await Model.findOne({ slug, _id: { $ne: this._id } })) {
      counter++;
      // Add random suffix to avoid collision loop
      const rand = Math.random().toString(36).slice(2, 6);
      slug = `${baseSlug}-${this.user.toString().slice(-4)}-${rand}`;
    }
    this.slug = slug;
  }
});

readingListSchema.index({ user: 1 });
// slug: unique already creates an index, no need for explicit .index()
readingListSchema.index({ isPublic: 1 });

module.exports = mongoose.model('ReadingList', readingListSchema);
