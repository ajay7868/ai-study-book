import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPlans, subscribePlan, verifySubscription } from '../api/subscriptionApi';
import { useAuth } from '../context/AuthContext';
import { formatPrice } from '../utils/formatters';
import Loader from '../components/common/Loader';
import toast from 'react-hot-toast';
import { FiCheck } from 'react-icons/fi';

const RAZORPAY_KEY = import.meta.env.VITE_RAZORPAY_KEY_ID;

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const PricingPage = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(null);
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const res = await getPlans();
        setPlans(res.data.data.plans);
      } catch {
        toast.error('Failed to load plans');
      } finally {
        setLoading(false);
      }
    };
    fetchPlans();
  }, []);

  const handleSubscribe = async (planId) => {
    if (!isAuthenticated) {
      navigate('/login?returnUrl=/pricing');
      return;
    }

    setSubscribing(planId);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) { toast.error('Failed to load payment gateway'); return; }

      const res = await subscribePlan(planId);
      const { razorpayOrderId, amount, currency, planName } = res.data.data;

      const options = {
        key: RAZORPAY_KEY,
        amount,
        currency,
        name: 'StudyWithPathShala',
        description: `Subscription: ${planName}`,
        order_id: razorpayOrderId,
        prefill: { contact: user?.phone || '' },
        handler: async (response) => {
          try {
            await verifySubscription({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            toast.success('Subscription activated! Enjoy unlimited reading.');
            navigate('/');
          } catch {
            toast.error('Payment verification failed');
          }
        },
        theme: { color: '#4F46E5' },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', () => toast.error('Payment failed'));
      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start subscription');
    } finally {
      setSubscribing(null);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-3">Choose Your Plan</h1>
        <p className="text-lg text-gray-600">Unlock unlimited access to all books</p>
      </div>

      {plans.length === 0 ? (
        <p className="text-center text-gray-500">No subscription plans available yet.</p>
      ) : (
        <div className="grid md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan._id}
              className={`relative bg-white rounded-2xl border-2 p-6 flex flex-col ${
                plan.isPopular ? 'border-indigo-500 shadow-lg' : 'border-gray-200'
              }`}
            >
              {plan.isPopular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-indigo-600 text-white text-xs font-semibold rounded-full">
                  Most Popular
                </div>
              )}

              <h3 className="text-xl font-bold text-gray-900 mb-1">{plan.name}</h3>
              <p className="text-sm text-gray-500 mb-4">{plan.description}</p>

              <div className="mb-6">
                <span className="text-4xl font-extrabold text-gray-900">
                  {formatPrice(plan.price)}
                </span>
                <span className="text-gray-500 text-sm">/{plan.interval}</span>
              </div>

              <ul className="space-y-3 mb-8 flex-1">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                    <FiCheck className="text-green-500 flex-shrink-0" />
                    {feature}
                  </li>
                ))}
              </ul>

              <button
                onClick={() => handleSubscribe(plan._id)}
                disabled={subscribing === plan._id}
                className={`w-full py-3 rounded-xl font-semibold transition-colors ${
                  plan.isPopular
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                } disabled:opacity-50`}
              >
                {subscribing === plan._id ? 'Processing...' : 'Subscribe'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PricingPage;
