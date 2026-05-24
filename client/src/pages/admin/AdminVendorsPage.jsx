import { useState, useEffect, useCallback } from 'react';
import { getAdminVendors, approveVendor, rejectVendor, suspendVendor, restoreVendor } from '../../api/vendorApi';
import { formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { FiCheck, FiX, FiSlash, FiRefreshCw } from 'react-icons/fi';

const STATUS_COLORS = {
  approved: 'bg-green-100 text-green-700',
  pending: 'bg-yellow-100 text-yellow-700',
  rejected: 'bg-red-100 text-red-700',
  suspended: 'bg-gray-100 text-gray-700',
};

const AdminVendorsPage = () => {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filter) params.status = filter;
      const res = await getAdminVendors(params);
      setVendors(res.data.data.vendors);
    } catch { toast.error('Failed to load vendors'); }
    finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleApprove = async (id) => {
    try { await approveVendor(id); toast.success('Vendor approved'); fetch(); }
    catch { toast.error('Failed'); }
  };
  const handleReject = async (id) => {
    const reason = prompt('Rejection reason:');
    if (!reason) return;
    try { await rejectVendor(id, reason); toast.success('Vendor rejected'); fetch(); }
    catch { toast.error('Failed'); }
  };
  const handleSuspend = async (id) => {
    if (!window.confirm('Suspend this vendor? All their books will be unpublished.')) return;
    try { await suspendVendor(id); toast.success('Vendor suspended'); fetch(); }
    catch { toast.error('Failed'); }
  };
  const handleRestore = async (id) => {
    if (!window.confirm('Restore this vendor? Their approved books will be re-published.')) return;
    try { const res = await restoreVendor(id); toast.success(res.data.message); fetch(); }
    catch { toast.error('Failed'); }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Vendors</h1>

      <div className="flex gap-2 mb-4">
        {['', 'pending', 'approved', 'rejected', 'suspended'].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-3 py-1.5 text-xs font-medium rounded-full ${filter === s ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
            {s || 'All'}
          </button>
        ))}
      </div>

      {loading ? <Loader /> : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead className="bg-gray-50">
              <tr className="text-left text-gray-500">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Books</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {vendors.map((v) => (
                <tr key={v._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{v.name}</td>
                  <td className="px-4 py-3 text-gray-600">{v.businessName}</td>
                  <td className="px-4 py-3 text-gray-600">{v.email}</td>
                  <td className="px-4 py-3">{v.totalBooks}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 text-xs rounded-full ${STATUS_COLORS[v.status]}`}>{v.status}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{formatDate(v.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      {v.status === 'pending' && (
                        <>
                          <button onClick={() => handleApprove(v._id)} className="p-1.5 text-green-600 hover:bg-green-50 rounded" title="Approve"><FiCheck /></button>
                          <button onClick={() => handleReject(v._id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="Reject"><FiX /></button>
                        </>
                      )}
                      {v.status === 'approved' && (
                        <button onClick={() => handleSuspend(v._id)} className="p-1.5 text-gray-600 hover:bg-gray-100 rounded" title="Suspend"><FiSlash /></button>
                      )}
                      {(v.status === 'suspended' || v.status === 'rejected') && (
                        <button onClick={() => handleRestore(v._id)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="Restore"><FiRefreshCw /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminVendorsPage;
