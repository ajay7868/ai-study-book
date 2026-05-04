const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Course name is required'],
      trim: true,
      maxlength: [150, 'Max 150 characters'],
    },
    code: {
      type: String,
      trim: true,
      default: '',
    },
    semester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Semester',
      required: [true, 'Semester is required'],
    },
    stream: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Stream',
      required: [true, 'Stream is required'],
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

courseSchema.index({ semester: 1, isActive: 1 });
courseSchema.index({ university: 1 });

module.exports = mongoose.model('Course', courseSchema);
