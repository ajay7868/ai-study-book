import { useState, useEffect } from 'react';
import { getVendorMe, updateVendorProfile } from '../../api/vendorApi';
import toast from 'react-hot-toast';
import { FiUser, FiMail, FiCreditCard } from 'react-icons/fi';

const VendorProfilePage = () => {
  const [vendor, setVendor] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getVendorMe()
      .then((res) => {
        const v = res.data.data.vendor || res.data.data;
        setVendor(v);
        setName(v.name || '');
        setEmail(v.email || '');
      })
      .catch(() => toast.error('Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateVendorProfile({ name, email });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-center py-12 text-gray-500">Loading...</div>;

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Vendor Profile</h1>

      <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-6">
        {/* Status badge */}
        {vendor?.status && (
          <div className="flex items-center gap-2">
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
              vendor.status === 'approved' ? 'bg-green-100 text-green-700' :
              vendor.status === 'pending' ? 'bg-amber-100 text-amber-700' :
              'bg-red-100 text-red-700'
            }`}>
              {vendor.status.charAt(0).toUpperCase() + vendor.status.slice(1)}
            </span>
            {vendor.commissionRate !== undefined && (
              <span className="text-xs text-gray-500">
                <FiCreditCard className="inline mr-1" />
                Commission: {vendor.commissionRate}%
              </span>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <FiUser className="inline mr-1" /> Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <FiMail className="inline mr-1" /> Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>

          {vendor?.phone && (
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Phone</label>
              <p className="text-gray-900">{vendor.phone}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {vendor?.bankAccount && (
          <div className="pt-4 border-t border-gray-200">
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Bank Details</h3>
            <div className="text-sm text-gray-600 space-y-1">
              {vendor.bankAccount.accountName && <p>Name: {vendor.bankAccount.accountName}</p>}
              {vendor.bankAccount.accountNumber && <p>Account: ****{vendor.bankAccount.accountNumber.slice(-4)}</p>}
              {vendor.bankAccount.ifsc && <p>IFSC: {vendor.bankAccount.ifsc}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VendorProfilePage;
