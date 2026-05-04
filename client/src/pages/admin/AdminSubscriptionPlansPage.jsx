import { useState, useEffect } from 'react';
import { getAdminPlans, createPlan, updatePlan, deletePlan } from '../../api/subscriptionApi';
import { formatPrice } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { FiPlus, FiEdit, FiTrash2, FiCheck, FiX } from 'react-icons/fi';

const AdminSubscriptionPlansPage = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '', description: '', price: '', duration: '', interval: 'monthly', features: '', isPopular: false,
  });
  const [saving, setSaving] = useState(false);

  const fetchPlans = async () => {
    try {
      const res = await getAdminPlans();
      setPlans(res.data.data.plans);
    } catch { toast.error('Failed to load plans'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchPlans(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createPlan({
        name: form.name,
        description: form.description,
        price: parseInt(form.price),
        duration: parseInt(form.duration),
        interval: form.interval,
        features: form.features.split('\n').filter(Boolean),
        isPopular: form.isPopular,
      });
      toast.success('Plan created');
      setShowForm(false);
      setForm({ name: '', description: '', price: '', duration: '', interval: 'monthly', features: '', isPopular: false });
      fetchPlans();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create');
    } finally { setSaving(false); }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Deactivate "${name}"?`)) return;
    try {
      await deletePlan(id);
      toast.success('Plan deactivated');
      fetchPlans();
    } catch { toast.error('Failed to deactivate'); }
  };

  const handleTogglePopular = async (id, current) => {
    try {
      await updatePlan(id, { isPopular: !current });
      fetchPlans();
    } catch { toast.error('Failed to update'); }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Subscription Plans</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
        >
          <FiPlus /> Add Plan
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-gray-50 rounded-xl p-6 mb-6 space-y-4 max-w-lg">
          <input type="text" placeholder="Plan name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          <input type="text" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          <div className="flex gap-3">
            <input type="number" placeholder="Price (paise)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required className="flex-1 px-4 py-2 border border-gray-300 rounded-lg" />
            <input type="number" placeholder="Duration (days)" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} required className="flex-1 px-4 py-2 border border-gray-300 rounded-lg" />
          </div>
          <select value={form.interval} onChange={(e) => setForm({ ...form, interval: e.target.value })} className="w-full px-4 py-2 border border-gray-300 rounded-lg">
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="yearly">Yearly</option>
          </select>
          <textarea placeholder="Features (one per line)" value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} rows={3} className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isPopular} onChange={(e) => setForm({ ...form, isPopular: e.target.checked })} /> Mark as popular
          </label>
          <button type="submit" disabled={saving} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            {saving ? 'Creating...' : 'Create Plan'}
          </button>
        </form>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-gray-50">
            <tr className="text-left text-gray-500">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Interval</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {plans.map((plan) => (
              <tr key={plan._id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">
                  {plan.name}
                  {plan.isPopular && <span className="ml-2 text-xs text-indigo-600 font-semibold">Popular</span>}
                </td>
                <td className="px-4 py-3">{formatPrice(plan.price)}</td>
                <td className="px-4 py-3">{plan.duration} days</td>
                <td className="px-4 py-3">{plan.interval}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 text-xs rounded-full ${plan.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {plan.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button onClick={() => handleTogglePopular(plan._id, plan.isPopular)} className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded" title="Toggle popular">
                      {plan.isPopular ? <FiX /> : <FiCheck />}
                    </button>
                    <button onClick={() => handleDelete(plan._id, plan.name)} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="Deactivate">
                      <FiTrash2 />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminSubscriptionPlansPage;
