import { useState } from 'react';
import { createOrder, verifyPayment } from '../../api/orderApi';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { formatPrice } from '../../utils/formatters';
import toast from 'react-hot-toast';
import { loadRazorpayScript, openRazorpayCheckout } from '../../utils/razorpay';

const PurchaseButton = ({ book, couponCode = '', priceOverride, onPurchaseSuccess }) => {
  const [loading, setLoading] = useState(false);
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const handlePurchase = async () => {
    if (!isAuthenticated) {
      navigate(`/login?returnUrl=/books/${book.slug || book._id}`);
      return;
    }

    setLoading(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Failed to load payment gateway');
        setLoading(false);
        return;
      }

      const normalizedCouponCode = (couponCode ?? '').trim();
      const res = await createOrder(book._id, normalizedCouponCode);
      const { razorpayOrderId, amount, currency, keyId } = res.data.data;

      openRazorpayCheckout({
        key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount,
        currency,
        name: 'StudyWithPathShala',
        description: `Purchase: ${book.title}`,
        orderId: razorpayOrderId,
        prefill: {
          contact: user?.phone || '',
        },
        themeColor: '#2563eb',
        onSuccess: async (response) => {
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
          } finally {
            setLoading(false);
          }
        },
        onFailure: () => {
          toast.error('Payment failed. Please try again.');
          setLoading(false);
        },
        onDismiss: () => {
          setLoading(false);
        },
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate purchase');
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handlePurchase}
      disabled={loading}
      className="w-full px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {loading ? 'Processing…' : `Buy for ${formatPrice(priceOverride ?? book.price)}`}
    </button>
  );
};

export default PurchaseButton;