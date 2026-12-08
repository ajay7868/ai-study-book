const mongoose = require('mongoose');

const userPreferencesSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    readerTheme: {
      type: String,
      enum: ['light', 'dark', 'sepia', 'cream', 'forest'],
      default: 'light',
    },
    fontSize: {
      type: String,
      enum: ['small', 'medium', 'large', 'xlarge'],
      default: 'large',
    },
    fontFamily: {
      type: String,
      enum: ['default', 'serif', 'dyslexic'],
      default: 'default',
    },
    brightness: {
      type: Number,
      min: 50,
      max: 150,
      default: 100,
    },
    ttsVoice: {
      type: String,
      default: '',
      maxlength: [200, 'Voice URI too long'],
    },
    ttsSpeed: {
      type: Number,
      min: 0.5,
      max: 2.0,
      default: 1.0,
    },
    ttsLanguage: {
      type: String,
      default: 'en-IN',
      maxlength: [10, 'Language code too long'],
    },
    readingDirection: {
      type: String,
      enum: ['ltr', 'rtl'],
      default: 'ltr',
    },
    examDate: {
      type: Date,
      default: null,
    },
    dailyPageTarget: {
      type: Number,
      default: null,
    },
    savedPageBook: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      default: null,
    },
    savedPageNumber: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
);

// user: unique already creates an index, no need for explicit .index()

module.exports = mongoose.model('UserPreferences', userPreferencesSchema);
