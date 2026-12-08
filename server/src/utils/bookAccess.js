const User = require('../models/User');
const UserSubscription = require('../models/UserSubscription');
const UserUniversity = require('../models/UserUniversity');
const ApiError = require('./ApiError');

const hasActiveSubscription = async (userId) => {
  const sub = await UserSubscription.findOne({
    user: userId,
    status: 'active',
    endDate: { $gt: new Date() },
  }).select('_id');
  return !!sub;
};

/**
 * Determine whether a user can access a specific book page.
 *
 * Rules:
 * - Free books: full access
 * - Paid books: preview pages are accessible to any authenticated user (AI routes are auth-gated)
 * - Beyond preview: requires purchase OR active subscription OR admin/superadmin
 */
const canAccessBookPage = async ({ book, user, pageNumber }) => {
  if (!book) return false;
  if (!pageNumber || Number.isNaN(Number(pageNumber)) || Number(pageNumber) < 1) return false;

  // Private university books: check enrollment
  if (book.visibility === 'private' && book.university) {
    if (!user) return false;
    if (user.role === 'admin' || user.role === 'superadmin') return true;
    if (user.role === 'user') {
      const enrolled = await UserUniversity.findOne({
        user: user.id,
        university: book.university,
      });
      return !!enrolled;
    }
    return false;
  }

  if (book.isFree) return true;
  if (Number(pageNumber) <= (book.previewPages || 0)) return true;

  if (!user) return false;

  if (user.role === 'admin' || user.role === 'superadmin') return true;
  if (user.role !== 'user') return false;

  const u = await User.findById(user.id).select('purchasedBooks revokedBooks isActive');
  if (!u || !u.isActive) return false;

  const bookIdStr = book._id.toString();
  const revoked = (u.revokedBooks || []).some((pid) => pid.toString() === bookIdStr);
  if (revoked) return false;

  const hasPurchased = (u.purchasedBooks || []).some((pid) => pid.toString() === bookIdStr);
  if (hasPurchased) return true;

  return hasActiveSubscription(user.id);
};

const assertCanAccessBookPage = async ({ book, user, pageNumber, errorMessage }) => {
  const ok = await canAccessBookPage({ book, user, pageNumber });
  if (!ok) {
    throw new ApiError(
      403,
      errorMessage || 'Purchase or subscription required to access this page'
    );
  }
};

module.exports = { canAccessBookPage, assertCanAccessBookPage };
