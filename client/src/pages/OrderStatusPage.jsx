import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getOrderById, retryOrder, verifyPayment } from '../api/orderApi';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/common/Loader';
import { formatPrice } from '../utils/formatters';
import { loadRazorpayScript, openRazorpayCheckout } from '../utils/razorpay';

const STATE_COPY = {
  paid: 'Paid',
  failed: 'Failed',
  pending: 'Pending',
};

const paymentStateOf = (order) => {
  if (order?.paymentState) return order.paymentState;
  if (order?.status === 'paid') return 'paid';
  if (order?.status === 'failed' || order?.status === 'refunded') return 'failed';
  return 'pending';
};

const OrderStatusPage = () => {
  const { orderId } = useParams();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getOrderById(orderId)
      .then((res) => {
        if (!cancelled) setOrder(res.data.data.order);
      })
      .catch(() => {
        if (!cancelled) setOrder(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [orderId]);

  const retry = async () => {
    setRetrying(true);
    try {
      const res = await retryOrder(orderId);
      const data = res.data.data;
      if (data.alreadyPaid) {
        setOrder((current) => ({ ...current, status: 'paid', paymentState: 'paid' }));
        toast.success('This order is already paid');
        return;
      }
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Failed to load payment gateway');
        return;
      }
      openRazorpayCheckout({
        key: data.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: data.amount,
        currency: data.currency || 'INR',
        name: 'StudyPathShala',
        description: order?.book?.title || 'Book purchase',
        orderId: data.razorpayOrderId,
        prefill: { contact: user?.phone || '' },
        themeColor: '#4f46e5',
        onSuccess: async (response) => {
          try {
            await verifyPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setOrder((current) => ({ ...current, status: 'paid', paymentState: 'paid' }));
            toast.success('Payment verified');
          } catch {
            toast.error('Payment verification failed');
          } finally {
            setRetrying(false);
          }
        },
        onFailure: () => {
          toast.error('Payment failed. Please try again.');
          setRetrying(false);
        },
        onDismiss: () => setRetrying(false),
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not retry payment');
      setRetrying(false);
    }
  };

  if (loading) return <Loader />;
  if (!order) {
    return (
      <div className="max-w-lg mx-auto px-4 py-10">
        <p className="text-gray-700">Order not found.</p>
        <Link to="/purchases" className="mt-4 inline-block text-indigo-700 font-semibold">Back to purchases</Link>
      </div>
    );
  }

  const state = paymentStateOf(order);
  const canRetry = state === 'failed' || state === 'pending';

  return (
    <div className="max-w-lg mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900">Order status</h1>
      <p className="mt-4 text-sm text-gray-600">{order.book?.title}</p>
      <p className="mt-2 text-lg font-semibold text-gray-900">{STATE_COPY[state] || state}</p>
      <p className="mt-1 text-sm text-gray-600">{formatPrice(order.amount)}</p>
      {canRetry && (
        <button
          type="button"
          onClick={retry}
          disabled={retrying}
          className="mt-6 min-h-[44px] px-4 rounded-lg bg-indigo-600 text-white font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 disabled:opacity-60"
        >
          {retrying ? 'Starting payment…' : 'Retry payment'}
        </button>
      )}
      <Link
        to="/purchases"
        className="mt-4 block text-sm font-semibold text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
      >
        Back to purchases
      </Link>
    </div>
  );
};

export default OrderStatusPage;
