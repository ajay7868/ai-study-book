const mongoose = require('mongoose');

const pageExamTagSchema = new mongoose.Schema(
  {
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    pageNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    year: {
      type: Number,
      required: true,
      min: 1990,
      max: 2100,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    ownerRole: {
      type: String,
      enum: ['teacher', 'vendor'],
      required: true,
    },
  },
  { timestamps: true }
);

pageExamTagSchema.index({ book: 1, pageNumber: 1 });

module.exports = mongoose.model('PageExamTag', pageExamTagSchema);
