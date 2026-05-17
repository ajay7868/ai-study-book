const Notification = require('../models/Notification');
const logger = require('../config/logger');

/**
 * Create a notification for any recipient (User, Vendor, Admin)
 */
const notify = async (recipientId, recipientModel, type, title, message, link = '', data = {}) => {
  try {
    await Notification.create({
      recipient: recipientId,
      recipientModel,
      type,
      title,
      message,
      link,
      data,
    });
  } catch (err) {
    logger.error('Failed to create notification', { err: err.message, type, recipientId });
  }
};

// ============ STUDENT NOTIFICATIONS ============

const notifyBadgeEarned = (userId, badgeName) =>
  notify(userId, 'User', 'badge_earned', 'Badge Earned!', `You earned the "${badgeName}" badge. Keep reading!`, '/profile');

const notifyStreakMilestone = (userId, days) =>
  notify(userId, 'User', 'streak_milestone', `${days}-Day Streak!`, `Amazing! You've been reading for ${days} days straight.`, '/profile');

const notifyDoubtUpvoted = (userId, question) =>
  notify(userId, 'User', 'doubt_upvoted', 'Your doubt was upvoted', `"${question.slice(0, 80)}..." was helpful to other students.`);

const notifyPurchaseSuccess = (userId, bookTitle) =>
  notify(userId, 'User', 'purchase_success', 'Purchase Successful', `You now have full access to "${bookTitle}". Happy reading!`);

const notifySubscriptionExpiring = (userId, daysLeft) =>
  notify(userId, 'User', 'subscription_expiring', 'Subscription Expiring', `Your subscription expires in ${daysLeft} days. Renew to keep reading.`, '/subscription');

// ============ VENDOR NOTIFICATIONS ============

const notifyVendorApprovedInApp = (vendorId) =>
  notify(vendorId, 'Vendor', 'vendor_approved', 'Account Approved!', 'Your vendor account is approved. Start uploading books now!', '/vendor/books/upload');

const notifyVendorRejectedInApp = (vendorId, reason) =>
  notify(vendorId, 'Vendor', 'vendor_rejected', 'Account Not Approved', `Reason: ${reason}. Contact support for details.`);

const notifyVendorSuspendedInApp = (vendorId) =>
  notify(vendorId, 'Vendor', 'vendor_suspended', 'Account Suspended', 'Your account has been suspended. All books unpublished.');

const notifyVendorRestoredInApp = (vendorId, booksRestored) =>
  notify(vendorId, 'Vendor', 'vendor_restored', 'Account Restored!', `Your account is active again. ${booksRestored} book(s) re-published.`, '/vendor');

const notifyBookApprovedInApp = (vendorId, bookTitle) =>
  notify(vendorId, 'Vendor', 'book_approved', 'Book Published!', `"${bookTitle}" is now live. Students can start reading.`, '/vendor/books');

const notifyBookRejectedInApp = (vendorId, bookTitle) =>
  notify(vendorId, 'Vendor', 'book_rejected', 'Book Not Approved', `"${bookTitle}" needs changes. Check requirements.`, '/vendor/books');

const notifyNewSale = (vendorId, bookTitle, earning) =>
  notify(vendorId, 'Vendor', 'new_sale', 'New Sale!', `"${bookTitle}" was purchased. You earned ₹${(earning / 100).toFixed(0)}.`, '/vendor');

const notifyNewReview = (vendorId, bookTitle, rating) =>
  notify(vendorId, 'Vendor', 'new_review', 'New Review', `"${bookTitle}" received a ${rating}-star review.`, '/vendor/books');

const notifyNewAuthorQuestion = ({
  recipientId,
  recipientModel,
  bookId,
  bookTitle,
  questionId,
  question,
  askedByName,
}) =>
  notify(
    recipientId,
    recipientModel,
    'author_question_received',
    'New Reader Question',
    `${askedByName || 'A reader'} asked: "${String(question || '').slice(0, 100)}${String(question || '').length > 100 ? '...' : ''}"`,
    recipientModel === 'Teacher' ? '/teacher/qa' : '/vendor/qa',
    { bookId, questionId, bookTitle }
  );

// ============ ADMIN NOTIFICATIONS ============

const notifyAdminNewVendor = (adminId, vendorName) =>
  notify(adminId, 'Admin', 'new_vendor_registration', 'New Vendor Application', `${vendorName} wants to become a vendor. Review their application.`, '/admin/vendors?status=pending');

const notifyAdminNewBookPending = (adminId, bookTitle, vendorName) =>
  notify(adminId, 'Admin', 'new_book_pending', 'Book Pending Approval', `"${bookTitle}" uploaded by ${vendorName} needs review.`, '/admin/books?approvalStatus=pending');

const notifyAdminAbuseDetected = (adminId, identifier) =>
  notify(adminId, 'Admin', 'abuse_detected', 'Abuse Detected', `User/IP ${identifier} has been blocked for rate limit violations.`, '/admin/blocked-users');

const notifyQuestionAnswered = ({
  userId,
  bookId,
  bookTitle,
  questionId,
  question,
  responderName,
  responderRole,
}) =>
  notify(
    userId,
    'User',
    'author_question_answered',
    'Your Question Was Answered',
    `${responderRole === 'teacher' ? 'Teacher' : 'Author'} ${responderName || ''} answered: "${String(question || '').slice(0, 100)}${String(question || '').length > 100 ? '...' : ''}"`,
    `/books/${bookId}`,
    { bookId, questionId, bookTitle }
  );

const notifyQuestionThreadReply = ({
  recipientId,
  recipientModel,
  bookId,
  bookTitle,
  questionId,
  question,
  actorName,
  actorRole,
}) =>
  notify(
    recipientId,
    recipientModel,
    'author_question_replied',
    'New Q&A Reply',
    `${actorRole === 'teacher' ? 'Teacher' : actorRole === 'vendor' ? 'Author' : actorName || 'Someone'} replied on "${String(question || '').slice(0, 90)}${String(question || '').length > 90 ? '...' : ''}"`,
    recipientModel === 'User' ? `/books/${bookId}` : recipientModel === 'Teacher' ? '/teacher/qa' : '/vendor/qa',
    { bookId, questionId, bookTitle }
  );

const notifyQuestionMention = ({
  recipientId,
  recipientModel,
  bookId,
  bookTitle,
  questionId,
  question,
  actorName,
  mentionLabel,
}) =>
  notify(
    recipientId,
    recipientModel,
    'author_question_mentioned',
    'You Were Mentioned in Q&A',
    `${actorName || 'Someone'} mentioned ${mentionLabel || 'you'} on "${String(question || '').slice(0, 90)}${String(question || '').length > 90 ? '...' : ''}"`,
    recipientModel === 'User' ? `/books/${bookId}` : recipientModel === 'Teacher' ? '/teacher/qa' : recipientModel === 'Admin' ? '/admin/qa' : '/vendor/qa',
    { bookId, questionId, bookTitle }
  );

module.exports = {
  notify,
  // Student
  notifyBadgeEarned, notifyStreakMilestone, notifyDoubtUpvoted,
  notifyPurchaseSuccess, notifySubscriptionExpiring,
  // Vendor
  notifyVendorApprovedInApp, notifyVendorRejectedInApp, notifyVendorSuspendedInApp, notifyVendorRestoredInApp,
  notifyBookApprovedInApp, notifyBookRejectedInApp, notifyNewSale, notifyNewReview,
  notifyNewAuthorQuestion, notifyQuestionAnswered, notifyQuestionThreadReply, notifyQuestionMention,
  // Admin
  notifyAdminNewVendor, notifyAdminNewBookPending, notifyAdminAbuseDetected,
};
