const Razorpay = require('razorpay');

let instance = null;

const getRazorpayInstance = () => {
  if (!instance) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || keyId.startsWith('rzp_test_your')) {
      console.warn('Razorpay not configured. Payments will not work.');
      return null;
    }
    instance = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }
  return instance;
};

module.exports = getRazorpayInstance;
