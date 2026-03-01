import { useState, useEffect } from 'react';
import { getAdminCoupons, createCoupon, deleteCoupon } from '../../api/couponApi';
import { formatPrice, formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { FiPlus, FiTrash2 } from 'react-icons/fi';

const AdminCouponsPage = () => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    code: '', discountType: 'percentage', discountValue: '', maxDiscount: '',
    minOrderAmount: '', expiresAt: '', usageLimit: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchCoupons = async () => {
    try {
      const res = await getAdminCoupons();
      setCoupons(res.data.data.coupons);
    } catch { toast.error('Failed to load coupons'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchCoupons(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createCoupon({
        code: form.code.toUpperCase(),
        discountType: form.discountType,
        discountValue: parseInt(form.discountValue),
        maxDiscount: form.maxDiscount ? parseInt(form.maxDiscount) : null,
        minOrderAmount: form.minOrderAmount ? parseInt(form.minOrderAmount) : 0,
        expiresAt: new Date(form.expiresAt),
        usageLimit: form.usageLimit ? parseInt(form.usageLimit) : null,
      });
      toast.success('Coupon created');
      setShowForm(false);
      setForm({ code: '', discountType: 'percentage', discountValue: '', maxDiscount: '', minOrderAmount: '', expiresAt: '', usageLimit: '' });
      fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create');
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Deactivate this coupon?')) return;
    try {
      await deleteCoupon(id);
      toast.success('Coupon deactivated');
      fetchCoupons();
    } catch { toast.error('Failed'); }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Coupons</h1>
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
          <FiPlus /> Add Coupon
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-gray-50 rounded-xl p-6 mb-6 space-y-3 max-w-lg">
          <input type="text" placeholder="Code (e.g., WELCOME20)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required className="w-full px-4 py-2 border border-gray-300 rounded-lg uppercase" />
          <div className="flex gap-3">
            <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="px-4 py-2 border border-gray-300 rounded-lg">
              <option value="percentage">Percentage</option>
              <option value="flat">Flat (paise)</option>
            </select>
            <input type="number" placeholder="Value" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} required className="flex-1 px-4 py-2 border border-gray-300 rounded-lg" />
          </div>
          <div className="flex gap-3">
            <input type="number" placeholder="Max discount (paise)" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg" />
            <input type="number" placeholder="Usage limit" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg" />
          </div>
          <input type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} required className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          <button type="submit" disabled={saving} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            {saving ? 'Creating...' : 'Create Coupon'}
          </button>
        </form>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-gray-50">
            <tr className="text-left text-gray-500">
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Used</th>
              <th className="px-4 py-3">Expires</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {coupons.map((c) => (
              <tr key={c._id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono font-semibold text-gray-900">{c.code}</td>
                <td className="px-4 py-3">{c.discountType === 'percentage' ? `${c.discountValue}%` : formatPrice(c.discountValue)}</td>
                <td className="px-4 py-3">{c.usedCount}{c.usageLimit ? `/${c.usageLimit}` : ''}</td>
                <td className="px-4 py-3 text-gray-500">{formatDate(c.expiresAt)}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 text-xs rounded-full ${c.isActive && new Date(c.expiresAt) > new Date() ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {c.isActive && new Date(c.expiresAt) > new Date() ? 'Active' : 'Expired'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => handleDelete(c._id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded"><FiTrash2 /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminCouponsPage;
