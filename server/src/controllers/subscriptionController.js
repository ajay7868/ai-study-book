const SubscriptionPlan = require('../models/SubscriptionPlan');
const UserSubscription = require('../models/UserSubscription');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { createRazorpayOrder, verifyRazorpaySignature } = require('../services/paymentService');
const { activateSubscriptionPayment, failSubscriptionPayment } = require('../services/subscriptionPaymentService');

// ============ PUBLIC ============

// @desc    Get active subscription plans
// @route   GET /api/subscriptions/plans
const getPlans = asyncHandler(async (req, res) => {
  const plans = await SubscriptionPlan.find({ isActive: true }).sort({ sortOrder: 1, price: 1 });
  res.status(200).json(new ApiResponse(200, { plans }));
});

// ============ USER ============

// @desc    Subscribe to a plan
// @route   POST /api/subscriptions/subscribe
const subscribe = asyncHandler(async (req, res) => {
  const { planId } = req.body;

  if (!planId) throw new ApiError(400, 'Plan ID is required');

  const plan = await SubscriptionPlan.findById(planId);
  if (!plan || !plan.isActive) throw new ApiError(404, 'Plan not found');

  // Check existing active subscription
  const existing = await UserSubscription.findOne({
    user: req.user.id,
    status: 'active',
    endDate: { $gt: new Date() },
  });
  if (existing) {
    throw new ApiError(400, 'You already have an active subscription');
  }

  // Create Razorpay order
  const razorpayOrder = await createRazorpayOrder(plan.price, plan.currency);

  // Create pending subscription
  const startDate = new Date();
  const endDate = new Date(startDate.getTime() + plan.duration * 24 * 60 * 60 * 1000);

  const subscription = await UserSubscription.create({
    user: req.user.id,
    plan: planId,
    status: 'pending',
    startDate,
    endDate,
    razorpayOrderId: razorpayOrder.id,
  });

  res.status(201).json(
    new ApiResponse(201, {
      subscriptionId: subscription._id,
      razorpayOrderId: razorpayOrder.id,
      amount: plan.price,
      currency: plan.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      planName: plan.name,
    }, 'Subscription order created')
  );
});

// @desc    Verify subscription payment
// @route   POST /api/subscriptions/verify
const verifySubscription = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    throw new ApiError(400, 'Payment details are required');
  }

  const existing = await UserSubscription.findOne({ razorpayOrderId, user: req.user.id });
  if (!existing) throw new ApiError(404, 'Subscription not found');

  // Idempotency (the webhook may have activated it already)
  if (existing.status === 'active' || existing.paidAt) {
    const populated = await UserSubscription.findById(existing._id).populate('plan', 'name interval duration');
    return res.status(200).json(new ApiResponse(200, { subscription: populated }, 'Subscription already active'));
  }

  if (existing.status !== 'pending' && existing.status !== 'expired') {
    throw new ApiError(400, `Subscription is not payable (status: ${existing.status})`);
  }

  const isValid = verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);

  if (!isValid) {
    await failSubscriptionPayment({ razorpayOrderId, reason: 'verify_signature_mismatch' });
    throw new ApiError(400, 'Payment verification failed');
  }

  const result = await activateSubscriptionPayment({
    razorpayOrderId,
    razorpayPaymentId,
    userId: req.user.id,
  });
  if (!result || result.blocked) throw new ApiError(409, 'Subscription could not be updated. Please retry.');

  const subscription = await UserSubscription.findById(result.subscription._id)
    .populate('plan', 'name interval duration');

  res.status(200).json(
    new ApiResponse(200, { subscription }, result.alreadyActive ? 'Subscription already active' : 'Subscription activated!')
  );
});

// @desc    Get current user subscription
// @route   GET /api/subscriptions/me
const getMySubscription = asyncHandler(async (req, res) => {
  const subscription = await UserSubscription.findOne({
    user: req.user.id,
    status: 'active',
    endDate: { $gt: new Date() },
  }).populate('plan', 'name interval duration price features');

  res.status(200).json(
    new ApiResponse(200, {
      subscription: subscription || null,
      isSubscribed: !!subscription,
    })
  );
});

// @desc    Cancel subscription
// @route   POST /api/subscriptions/cancel
const cancelSubscription = asyncHandler(async (req, res) => {
  const subscription = await UserSubscription.findOne({
    user: req.user.id,
    status: 'active',
  });

  if (!subscription) throw new ApiError(404, 'No active subscription found');

  subscription.cancelledAt = new Date();
  subscription.autoRenew = false;
  await subscription.save();

  res.status(200).json(
    new ApiResponse(200, { subscription }, 'Subscription cancelled. Access remains until ' + subscription.endDate.toLocaleDateString())
  );
});

// ============ ADMIN ============

// @desc    Admin: Get all plans (including inactive)
// @route   GET /api/admin/subscription-plans
const getAdminPlans = asyncHandler(async (req, res) => {
  const plans = await SubscriptionPlan.find().sort({ sortOrder: 1 });
  res.status(200).json(new ApiResponse(200, { plans }));
});

// @desc    Admin: Create plan
// @route   POST /api/admin/subscription-plans
const createPlan = asyncHandler(async (req, res) => {
  const { name, description, price, duration, interval, features, isPopular, sortOrder } = req.body;

  if (!name || !price || !duration || !interval) {
    throw new ApiError(400, 'Name, price, duration, and interval are required');
  }

  const plan = await SubscriptionPlan.create({
    name, description, price, duration, interval,
    features: features || [],
    isPopular: isPopular || false,
    sortOrder: sortOrder || 0,
  });

  res.status(201).json(new ApiResponse(201, { plan }, 'Plan created'));
});

// @desc    Admin: Update plan
// @route   PUT /api/admin/subscription-plans/:id
const updatePlan = asyncHandler(async (req, res) => {
  const plan = await SubscriptionPlan.findByIdAndUpdate(
    req.params.id,
    req.body,
    { returnDocument: 'after', runValidators: true }
  );
  if (!plan) throw new ApiError(404, 'Plan not found');
  res.status(200).json(new ApiResponse(200, { plan }, 'Plan updated'));
});

// @desc    Admin: Delete plan (soft)
// @route   DELETE /api/admin/subscription-plans/:id
const deletePlan = asyncHandler(async (req, res) => {
  const plan = await SubscriptionPlan.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { returnDocument: 'after' }
  );
  if (!plan) throw new ApiError(404, 'Plan not found');
  res.status(200).json(new ApiResponse(200, null, 'Plan deactivated'));
});

// ============ TRIAL ============

// @desc    Start 7-day free trial
// @route   POST /api/subscriptions/trial/start
const startTrial = asyncHandler(async (req, res) => {
  const { initiateTrial } = require('../services/trialService');

  const trialInfo = await initiateTrial(req.user.id);
  res.status(201).json(
    new ApiResponse(201, { trial: trialInfo }, 'Free trial started! Enjoy 7 days of premium access.')
  );
});

// @desc    Get trial status
// @route   GET /api/subscriptions/trial/status
const getTrialStatus = asyncHandler(async (req, res) => {
  const { getTrialInfo } = require('../services/trialService');

  const trialInfo = await getTrialInfo(req.user.id);
  res.status(200).json(
    new ApiResponse(200, { trial: trialInfo })
  );
});

module.exports = {
  getPlans, subscribe, verifySubscription, getMySubscription, cancelSubscription,
  getAdminPlans, createPlan, updatePlan, deletePlan,
  startTrial, getTrialStatus,
};
