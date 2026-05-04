const mongoose = require('mongoose');

const badgeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
    },
    description: {
      type: String,
      required: true,
    },
    icon: {
      type: String,
      required: true,
    },
    criteriaType: {
      type: String,
      enum: ['books_completed', 'reading_streak', 'pages_read', 'reviews_written', 'reading_hours'],
      required: true,
    },
    criteriaThreshold: {
      type: Number,
      required: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Badge', badgeSchema);
