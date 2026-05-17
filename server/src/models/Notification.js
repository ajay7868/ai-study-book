const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'recipientModel',
    },
    recipientModel: {
      type: String,
      required: true,
      enum: ['User', 'Vendor', 'Teacher', 'Admin'],
    },
    type: {
      type: String,
      required: true,
      enum: [
        // Student notifications
        'badge_earned', 'streak_milestone', 'doubt_upvoted', 'new_book_in_category',
        'subscription_expiring', 'purchase_success',
        // Vendor notifications
        'vendor_approved', 'vendor_rejected', 'vendor_suspended', 'vendor_restored',
        'book_approved', 'book_rejected', 'book_restored', 'new_sale', 'new_review', 'payout_processed',
        // Author Q&A notifications
        'author_question_received', 'author_question_answered', 'author_question_replied', 'author_question_mentioned',
        // Admin notifications
        'new_vendor_registration', 'new_book_pending', 'abuse_detected',
        // General
        'system', 'welcome',
      ],
    },
    title: {
      type: String,
      required: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      maxlength: 500,
    },
    link: {
      type: String,
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, recipientModel: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }); // Auto-delete after 30 days

module.exports = mongoose.model('Notification', notificationSchema);
