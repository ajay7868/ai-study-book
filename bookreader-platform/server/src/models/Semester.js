const mongoose = require('mongoose');

const semesterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Semester name is required'],
      trim: true,
      maxlength: [50, 'Max 50 characters'],
    },
    number: {
      type: Number,
      required: [true, 'Semester number is required'],
      min: [1, 'Min semester is 1'],
      max: [12, 'Max semester is 12'],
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
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

semesterSchema.index({ stream: 1, number: 1 }, { unique: true });
semesterSchema.index({ stream: 1, isActive: 1 });

module.exports = mongoose.model('Semester', semesterSchema);
