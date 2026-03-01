const mongoose = require('mongoose');
const slugify = require('slugify');

const collectionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Collection name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    type: {
      type: String,
      enum: ['semester', 'subject', 'curated', 'exam'],
      default: 'curated',
    },
    coverImage: {
      type: String,
      default: '',
    },
    books: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
    }],
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

collectionSchema.pre('validate', function () {
  if (this.isModified('name')) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
});

collectionSchema.index({ type: 1, isActive: 1, sortOrder: 1 });

module.exports = mongoose.model('Collection', collectionSchema);
