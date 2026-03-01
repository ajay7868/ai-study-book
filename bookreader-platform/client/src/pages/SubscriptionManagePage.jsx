import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMySubscription, cancelSubscription } from '../api/subscriptionApi';
import { formatPrice, formatDate } from '../utils/formatters';
import Loader from '../components/common/Loader';
import toast from 'react-hot-toast';
import { FiCheck, FiAlertCircle } from 'react-icons/fi';

const SubscriptionManagePage = () => {
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  const fetchSubscription = async () => {
    try {
      const res = await getMySubscription();
      setSubscription(res.data.data.subscription);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscription();
  }, []);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel your subscription?')) return;
    setCancelling(true);
    try {
      await cancelSubscription();
      toast.success('Subscription cancelled');
      fetchSubscription();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">My Subscription</h1>

      {!subscription ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <FiAlertCircle className="mx-auto text-4xl text-gray-400 mb-3" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Subscription</h3>
          <p className="text-gray-500 text-sm mb-4">Subscribe to get unlimited access to all books.</p>
          <Link
            to="/pricing"
            className="inline-block px-6 py-2.5 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700"
          >
            View Plans
          </Link>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-900">{subscription.plan.name}</h3>
            <span className={`px-3 py-1 text-xs font-semibold rounded-full ${
              subscription.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
            }`}>
              {subscription.status}
            </span>
          </div>

          <div className="space-y-3 mb-6">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Price</span>
              <span className="text-gray-900 font-medium">{formatPrice(subscription.plan.price)}/{subscription.plan.interval}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Started</span>
              <span className="text-gray-900">{formatDate(subscription.startDate)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Expires</span>
              <span className="text-gray-900">{formatDate(subscription.endDate)}</span>
            </div>
          </div>

          {subscription.plan.features?.length > 0 && (
            <div className="border-t border-gray-100 pt-4 mb-6">
              <p className="text-sm font-medium text-gray-700 mb-2">Includes:</p>
              <ul className="space-y-1">
                {subscription.plan.features.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                    <FiCheck className="text-green-500" /> {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {subscription.status === 'active' && (
            <button
              onClick={handleCancel}
              disabled={cancelling}
              className="w-full py-2.5 border border-red-300 text-red-600 font-medium rounded-lg hover:bg-red-50 disabled:opacity-50"
            >
              {cancelling ? 'Cancelling...' : 'Cancel Subscription'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default SubscriptionManagePage;
