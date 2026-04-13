const mongoose = require('mongoose');
const slugify = require('slugify');

const streamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Stream name is required'],
      trim: true,
      maxlength: [100, 'Max 100 characters'],
    },
    slug: {
      type: String,
      lowercase: true,
    },
    university: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: [true, 'University is required'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [500, 'Max 500 characters'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

streamSchema.pre('validate', function () {
  if (this.name) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
});

streamSchema.index({ university: 1, slug: 1 }, { unique: true });
streamSchema.index({ university: 1, isActive: 1 });

module.exports = mongoose.model('Stream', streamSchema);
