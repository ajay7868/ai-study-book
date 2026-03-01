import { useState } from 'react';
import { createOrder, verifyPayment } from '../../api/orderApi';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { formatPrice } from '../../utils/formatters';
import toast from 'react-hot-toast';

const RAZORPAY_KEY = import.meta.env.VITE_RAZORPAY_KEY_ID;

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const PurchaseButton = ({ book, onPurchaseSuccess }) => {
  const [loading, setLoading] = useState(false);
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const handlePurchase = async () => {
    if (!isAuthenticated) {
      navigate(`/login?returnUrl=/books/${book._id}`);
      return;
    }

    setLoading(true);
    try {
      // Load Razorpay script
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Failed to load payment gateway');
        return;
      }

      // Create order
      const res = await createOrder(book._id);
      const { razorpayOrderId, amount, currency } = res.data.data;

      // Open Razorpay checkout
      const options = {
        key: RAZORPAY_KEY,
        amount,
        currency,
        name: 'StudyWithPathShala',
        description: `Purchase: ${book.title}`,
        order_id: razorpayOrderId,
        prefill: {
          contact: user?.phone || '',
        },
        handler: async (response) => {
          try {
            await verifyPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            toast.success('Purchase successful! You can now read the full book.');
            onPurchaseSuccess?.();
          } catch {
            toast.error('Payment verification failed. Contact support.');
          }
        },
        theme: {
          color: '#2563eb',
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', () => {
        toast.error('Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate purchase');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handlePurchase}
      disabled={loading}
      className="w-full px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {loading ? 'Processing...' : `Buy for ${formatPrice(book.price)}`}
    </button>
  );
};

export default PurchaseButton;
