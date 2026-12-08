const mongoose = require('mongoose');
const slugify = require('slugify');

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    author: {
      type: String,
      required: [true, 'Author name is required'],
      trim: true,
      maxlength: [100, 'Author name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    coverImage: {
      type: String,
      default: '',
    },
    pdfFile: {
      type: String,
      required: [true, 'PDF file is required'],
    },
    pdfStorageKey: {
      type: String,
      default: '',
    },
    // Uploaded format. EPUB/TXT are converted to the PDF in pdfFile at upload time.
    sourceFormat: {
      type: String,
      enum: ['pdf', 'epub', 'txt'],
      default: 'pdf',
    },
    pdfVersion: {
      type: Number,
      default: 1,
      min: 1,
    },
    totalPages: {
      type: Number,
      default: 0,
    },
    previewPages: {
      type: Number,
      default: 5,
      min: [1, 'Preview pages must be at least 1'],
    },
    isFree: {
      type: Boolean,
      default: false,
    },
    price: {
      type: Number,
      default: 0,
      min: [0, 'Price cannot be negative'],
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      default: null, // null = platform-owned book (admin uploaded)
    },
    approvalStatus: {
      type: String,
      enum: ['approved', 'pending', 'rejected'],
      default: 'approved', // Admin books auto-approved
    },
    language: {
      type: String,
      default: 'en',
      maxlength: [10, 'Language code cannot exceed 10 characters'],
      trim: true,
    },
    textDirection: {
      type: String,
      enum: ['ltr', 'rtl'],
      default: 'ltr',
    },
    audioFile: {
      type: String,
      default: '',
    },
    hasAudio: {
      type: Boolean,
      default: false,
    },
    audioDurationSeconds: {
      type: Number,
      default: 0,
    },
    audioPrice: {
      type: Number,
      default: 0,
      min: [0, 'Audio price cannot be negative'],
    },
    // University & Teacher fields
    visibility: {
      type: String,
      enum: ['public_free', 'public_paid', 'private'],
      default: 'public_paid',
    },
    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      default: null,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      default: null,
    },
    stream: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Stream',
      default: null,
    },
    semester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      default: null,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
    },
    chapters: {
      type: [{
        title: { type: String, trim: true, maxlength: 200 },
        startPage: { type: Number, min: 1 },
      }],
      default: undefined,
    },
    chaptersReady: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Auto-generate slug from title + author
bookSchema.pre('validate', async function () {
  if (this.isModified('title') || !this.slug) {
    let baseSlug = slugify(`${this.title} ${this.author}`, { lower: true, strict: true });
    let slug = baseSlug;
    let counter = 1;

    // Handle duplicates
    const Book = mongoose.model('Book');
    while (await Book.findOne({ slug, _id: { $ne: this._id } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }
    this.slug = slug;
  }
});

// Text index for search. `language` holds codes like 'hi' that MongoDB's text index
// can't stem; without an override, saving such a book fails. The override field never
// exists, so every book uses the English default (same as before for 'en' books).
bookSchema.index(
  { title: 'text', author: 'text', description: 'text' },
  { language_override: 'textIndexLanguage' }
);
bookSchema.index({ category: 1 });
bookSchema.index({ isFree: 1 });
bookSchema.index({ isPublished: 1 });
bookSchema.index({ university: 1, visibility: 1 });

module.exports = mongoose.model('Book', bookSchema);
