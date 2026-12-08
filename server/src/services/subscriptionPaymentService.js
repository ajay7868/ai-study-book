const SubscriptionPlan = require('../models/SubscriptionPlan');
const UserSubscription = require('../models/UserSubscription');

const DAY_MS = 24 * 60 * 60 * 1000;

// A subscription that has never been paid. 'expired' is included because a failed
// attempt (payment.failed, bad verify signature) expires it, but Razorpay lets the
// user retry on the same order and a later capture must still activate it.
const UNPAID_FILTER = {
  status: { $in: ['pending', 'expired'] },
  paidAt: null,
  razorpayPaymentId: null,
};

/**
 * Activate the subscription for a paid Razorpay order exactly once.
 * Used by both the browser verify call and the webhook; whichever lands first wins.
 * Returns null when no subscription uses this Razorpay order.
 */
const activateSubscriptionPayment = async ({ razorpayOrderId, razorpayPaymentId = null, userId = null }) => {
  const query = { razorpayOrderId };
  if (userId) query.user = userId;
  const existing = await UserSubscription.findOne(query);
  if (!existing) return null;

  if (existing.status === 'active' || existing.paidAt || existing.razorpayPaymentId) {
    return { subscription: existing, alreadyActive: true };
  }
  if (!UNPAID_FILTER.status.$in.includes(existing.status)) {
    return { subscription: existing, blocked: true };
  }

  // Access starts when payment lands, not when checkout was opened.
  const plan = await SubscriptionPlan.findById(existing.plan).select('duration');
  const durationDays = plan?.duration
    || Math.max(1, Math.round((existing.endDate - existing.startDate) / DAY_MS));
  const paidAt = new Date();

  const subscription = await UserSubscription.findOneAndUpdate(
    { _id: existing._id, ...UNPAID_FILTER },
    {
      status: 'active',
      razorpayPaymentId,
      paidAt,
      startDate: paidAt,
      endDate: new Date(paidAt.getTime() + durationDays * DAY_MS),
      failedAt: null,
      failureReason: null,
    },
    { returnDocument: 'after' }
  );

  if (!subscription) {
    return { subscription: await UserSubscription.findById(existing._id), alreadyActive: true };
  }
  return { subscription, alreadyActive: false };
};

/** Mark a still-pending subscription failed. Never touches one that is already paid. */
const failSubscriptionPayment = async ({ razorpayOrderId, reason = 'payment_failed' }) => {
  const subscription = await UserSubscription.findOneAndUpdate(
    { razorpayOrderId, status: 'pending', paidAt: null },
    {
      status: 'expired',
      failedAt: new Date(),
      failureReason: String(reason).slice(0, 200),
    },
    { returnDocument: 'after' }
  );
  if (subscription) return { subscription, failed: true };

  const existing = await UserSubscription.findOne({ razorpayOrderId });
  return existing ? { subscription: existing, failed: false } : null;
};

module.exports = { activateSubscriptionPayment, failSubscriptionPayment };
