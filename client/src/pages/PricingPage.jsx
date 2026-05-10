import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPlans, subscribePlan, verifySubscription } from '../api/subscriptionApi';
import { useAuth } from '../context/AuthContext';
import { formatPrice } from '../utils/formatters';
import Loader from '../components/common/Loader';
import SEO from '../components/common/SEO';
import SeoFaqSection from '../components/common/SeoFaqSection';
import { DEFAULT_SEO_KEYWORDS, SITE_URL } from '../utils/seo';
import { getPublicSeoForPath, getFaqGraphEntityForPath } from '../utils/seoPublicMetadata';
import toast from 'react-hot-toast';
import { FiCheck } from 'react-icons/fi';
import { loadRazorpayScript, openRazorpayCheckout } from '../utils/razorpay';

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
      if (!loaded) {
        toast.error('Failed to load payment gateway');
        setSubscribing(null);
        return;
      }

      const res = await subscribePlan(planId);
      const { razorpayOrderId, amount, currency, keyId, planName } = res.data.data;

      openRazorpayCheckout({
        key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount,
        currency,
        name: 'StudyWithPathShala',
        description: `Subscription: ${planName}`,
        orderId: razorpayOrderId,
        prefill: { contact: user?.phone || '' },
        themeColor: '#4F46E5',
        onSuccess: async (response) => {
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
          } finally {
            setSubscribing(null);
          }
        },
        onFailure: () => {
          toast.error('Payment failed');
          setSubscribing(null);
        },
        onDismiss: () => {
          setSubscribing(null);
        },
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start subscription');
      setSubscribing(null);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <SEO
        title="Pricing Plans"
        description="Choose a StudyWithPathShala plan for unlimited access to ebooks, online textbooks, free and paid books, and AI-powered study tools for students."
        keywords={`${DEFAULT_SEO_KEYWORDS}, ebook subscription, online books subscription, student study plan, unlimited books, AI study tools pricing`}
        url="/pricing"
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              name: 'StudyWithPathShala Pricing Plans',
              description: 'Subscription plans for unlimited ebook reading, online textbooks, and AI-powered study tools.',
            },
            getFaqGraphEntityForPath('/pricing', SITE_URL),
          ].filter(Boolean),
        }}
      />

      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-3 text-balance">Choose Your Plan</h1>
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
                className={`w-full py-3 rounded-xl font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                  plan.isPopular
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                } disabled:opacity-50`}
              >
                {subscribing === plan._id ? 'Processing…' : 'Subscribe'}
              </button>
            </div>
          ))}
        </div>
      )}

      <SeoFaqSection faq={getPublicSeoForPath('/pricing', SITE_URL)?.faq} />
    </div>
  );
};

export default PricingPage;
