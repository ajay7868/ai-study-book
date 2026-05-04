export const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector('script[data-razorpay-checkout="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true), { once: true });
      existingScript.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

export const openRazorpayCheckout = ({
  key,
  amount,
  currency,
  name,
  description,
  orderId,
  prefill,
  themeColor,
  onSuccess,
  onFailure,
  onDismiss,
}) => {
  const razorpay = new window.Razorpay({
    key,
    amount,
    currency,
    name,
    description,
    order_id: orderId,
    prefill,
    handler: onSuccess,
    modal: {
      ondismiss: onDismiss,
    },
    theme: {
      color: themeColor,
    },
  });

  razorpay.on('payment.failed', onFailure);
  razorpay.open();
  return razorpay;
};
