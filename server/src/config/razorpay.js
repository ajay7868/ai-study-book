const Razorpay = require('razorpay');

let instance = null;

const isPlaceholderKey = (val) => {
  if (!val || typeof val !== 'string') return true;
  const trimmed = val.trim();
  if (!trimmed) return true;
  return /^(rzp_test_your|your_|change_me|placeholder|<.*>)/i.test(trimmed);
};

const getRazorpayInstance = () => {
  if (!instance) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (isPlaceholderKey(keyId) || isPlaceholderKey(keySecret)) {
      console.warn('Razorpay not configured. Payments will be disabled.');
      return null;
    }
    instance = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }
  return instance;
};

module.exports = getRazorpayInstance;
