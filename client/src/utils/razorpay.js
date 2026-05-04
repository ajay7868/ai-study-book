let razorpayLoadPromise = null;

export const loadRazorpayScript = () => {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }

  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise((resolve) => {
    let settled = false;
    let timeoutId;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      razorpayLoadPromise = null;
      resolve(ok);
    };

    if (window.Razorpay) {
      finish(true);
      return;
    }

    timeoutId = window.setTimeout(() => finish(!!window.Razorpay), 15000);

    const existingScript = document.querySelector('script[data-razorpay-checkout="true"]');
    if (existingScript) {
      if (existingScript.dataset.razorpayLoaded === 'true') {
        finish(!!window.Razorpay);
        return;
      }

      const onLoad = () => {
        existingScript.dataset.razorpayLoaded = 'true';
        finish(!!window.Razorpay);
      };
      const onError = () => {
        existingScript.remove();
        finish(false);
      };

      existingScript.addEventListener('load', onLoad, { once: true });
      existingScript.addEventListener('error', onError, { once: true });

      queueMicrotask(() => {
        if (window.Razorpay) {
          existingScript.dataset.razorpayLoaded = 'true';
          finish(true);
        }
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => {
      script.dataset.razorpayLoaded = 'true';
      finish(!!window.Razorpay);
    };
    script.onerror = () => {
      script.remove();
      finish(false);
    };
    document.body.appendChild(script);
  });

  return razorpayLoadPromise;
};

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
