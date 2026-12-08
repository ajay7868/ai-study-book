import { useState, useEffect, useCallback } from 'react';
import {
  getAdminVendors, getAdminVendorById, approveVendor, rejectVendor,
  suspendVendor, restoreVendor, updateVendorCommission,
} from '../../api/vendorApi';
import { formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import {
  FiCheck, FiX, FiSlash, FiRefreshCw, FiExternalLink, FiDollarSign,
  FiBookOpen, FiFileText, FiCalendar, FiUser, FiInfo,
} from 'react-icons/fi';

const STATUS_COLORS = {
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  rejected: 'bg-rose-100 text-rose-800 border-rose-200',
  suspended: 'bg-zinc-100 text-zinc-800 border-zinc-200',
};

const AdminVendorsPage = () => {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [commissionRate, setCommissionRate] = useState(30);
  const [savingCommission, setSavingCommission] = useState(false);

  const fetchVendorsList = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filter) params.status = filter;
      const res = await getAdminVendors(params);
      setVendors(res.data.data.vendors);
    } catch {
      toast.error('Failed to load vendors');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchVendorsList();
  }, [fetchVendorsList]);

  const handleSelectVendor = async (id) => {
    try {
      const res = await getAdminVendorById(id);
      const data = res.data.data;
      setSelectedVendor(data);
      setCommissionRate(data.vendor.commissionRate ?? 30);
    } catch {
      toast.error('Failed to load vendor details');
    }
  };

  const handleApprove = async (id) => {
    try {
      await approveVendor(id);
      toast.success('Vendor approved successfully');
      fetchVendorsList();
      if (selectedVendor?.vendor?._id === id) {
        handleSelectVendor(id);
      }
    } catch {
      toast.error('Approval failed');
    }
  };

  const handleReject = async (id) => {
    const reason = prompt('Please enter the reason for rejection:');
    if (reason === null) return; // Cancelled
    if (!reason.trim()) {
      toast.error('Rejection reason is required');
      return;
    }
    try {
      await rejectVendor(id, reason.trim());
      toast.success('Vendor application rejected');
      fetchVendorsList();
      if (selectedVendor?.vendor?._id === id) {
        handleSelectVendor(id);
      }
    } catch {
      toast.error('Rejection failed');
    }
  };

  const handleSuspend = async (id) => {
    if (!window.confirm('Are you sure you want to suspend this vendor? All their books will be unpublished.')) return;
    try {
      await suspendVendor(id);
      toast.success('Vendor account suspended');
      fetchVendorsList();
      if (selectedVendor?.vendor?._id === id) {
        handleSelectVendor(id);
      }
    } catch {
      toast.error('Suspension failed');
    }
  };

  const handleRestore = async (id) => {
    if (!window.confirm('Restore this vendor account? Approved books will be re-published.')) return;
    try {
      const res = await restoreVendor(id);
      toast.success(res.data.message || 'Vendor account restored');
      fetchVendorsList();
      if (selectedVendor?.vendor?._id === id) {
        handleSelectVendor(id);
      }
    } catch {
      toast.error('Failed to restore vendor');
    }
  };

  const handleSaveCommission = async () => {
    if (!selectedVendor?.vendor?._id) return;
    setSavingCommission(true);
    try {
      await updateVendorCommission(selectedVendor.vendor._id, commissionRate);
      toast.success(`Platform commission set to ${commissionRate}%`);
      setSelectedVendor((prev) => ({
        ...prev,
        vendor: { ...prev.vendor, commissionRate },
      }));
      fetchVendorsList();
    } catch {
      toast.error('Failed to update commission rate');
    } finally {
      setSavingCommission(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Partner & Vendor Management</h1>
          <p className="text-sm text-gray-500 mt-1">Review onboarding applications, verify business credentials, and configure commission rates.</p>
        </div>
      </div>

      {/* FILTER TABS */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-4">
        {[
          { key: '', label: 'All Partners' },
          { key: 'pending', label: 'Pending Verification' },
          { key: 'approved', label: 'Approved Partners' },
          { key: 'rejected', label: 'Rejected Applications' },
          { key: 'suspended', label: 'Suspended Partners' },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setFilter(item.key)}
            className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-all ${
              filter === item.key
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100'
                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* VENDORS TABLE */}
        <div className={`bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden ${selectedVendor ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          {loading ? (
            <div className="py-12"><Loader /></div>
          ) : vendors.length === 0 ? (
            <div className="text-center py-12 text-gray-400">No partners found in this category.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold border-b border-gray-100">
                  <tr>
                    <th className="px-5 py-4">Partner / Business</th>
                    <th className="px-5 py-4">Contact</th>
                    <th className="px-5 py-4 text-center">Books</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {vendors.map((v) => (
                    <tr
                      key={v._id}
                      onClick={() => handleSelectVendor(v._id)}
                      className={`hover:bg-indigo-50/20 cursor-pointer transition-colors ${
                        selectedVendor?.vendor?._id === v._id ? 'bg-indigo-50/40' : ''
                      }`}
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900 text-sm">{v.name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{v.businessName} ({v.businessType})</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-gray-700 text-xs">{v.email}</p>
                        <p className="text-gray-500 text-[11px] mt-0.5">{v.phone}</p>
                      </td>
                      <td className="px-5 py-4 text-center font-bold text-gray-700">{v.totalBooks}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-block px-2.5 py-1 text-[10px] font-bold rounded-full border uppercase tracking-wide ${STATUS_COLORS[v.status]}`}>
                          {v.status}
                        </span>
                      </td>
                      <td className="px-5 py-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex gap-1">
                          {v.status === 'pending' && (
                            <>
                              <button
                                onClick={() => handleApprove(v._id)}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 rounded-lg transition-all"
                                title="Approve"
                              >
                                <FiCheck />
                              </button>
                              <button
                                onClick={() => handleReject(v._id)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded-lg transition-all"
                                title="Reject"
                              >
                                <FiX />
                              </button>
                            </>
                          )}
                          {v.status === 'approved' && (
                            <button
                              onClick={() => handleSuspend(v._id)}
                              className="p-1.5 text-zinc-500 hover:bg-zinc-100 border border-transparent hover:border-zinc-300 rounded-lg transition-all"
                              title="Suspend"
                            >
                              <FiSlash />
                            </button>
                          )}
                          {(v.status === 'suspended' || v.status === 'rejected') && (
                            <button
                              onClick={() => handleRestore(v._id)}
                              className="p-1.5 text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-200 rounded-lg transition-all"
                              title="Restore"
                            >
                              <FiRefreshCw />
                            </button>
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

        {/* VENDOR DETAIL PANEL */}
        {selectedVendor && (
          <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl shadow-md p-6 space-y-6 relative overflow-hidden animate-fade-in">
            <button
              onClick={() => setSelectedVendor(null)}
              className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              <FiX className="text-lg" />
            </button>

            {/* Profile Summary */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center justify-center text-indigo-600">
                  <FiUser className="text-xl" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900 leading-tight">{selectedVendor.vendor.name}</h2>
                  <p className="text-xs text-gray-500">{selectedVendor.vendor.businessName} ({selectedVendor.vendor.businessType})</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl text-xs border border-gray-100">
                <div>
                  <p className="text-gray-400 font-medium">Email</p>
                  <p className="text-gray-700 font-semibold mt-0.5 break-all">{selectedVendor.vendor.email}</p>
                </div>
                <div>
                  <p className="text-gray-400 font-medium">Phone</p>
                  <p className="text-gray-700 font-semibold mt-0.5">{selectedVendor.vendor.phone}</p>
                </div>
                <div>
                  <p className="text-gray-400 font-medium">Status</p>
                  <span className={`inline-block px-2 py-0.5 font-bold rounded text-[10px] mt-1 border uppercase ${STATUS_COLORS[selectedVendor.vendor.status]}`}>
                    {selectedVendor.vendor.status}
                  </span>
                </div>
                <div>
                  <p className="text-gray-400 font-medium">Joined Date</p>
                  <p className="text-gray-700 font-semibold mt-0.5">{formatDate(selectedVendor.vendor.createdAt)}</p>
                </div>
              </div>
            </div>

            {/* Legal Verification Block */}
            <div className="border-t border-gray-100 pt-5 space-y-3">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <FiInfo /> Legal & Verification Details
              </h3>
              <div className="bg-amber-500/5 border border-amber-500/10 rounded-xl p-4 space-y-2.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-500 font-medium">Tax ID (PAN/GSTIN):</span>
                  <span className="font-bold text-gray-800 bg-white px-2 py-0.5 border rounded">
                    {selectedVendor.vendor.taxId || 'Not Provided'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-500 font-medium">Terms Accepted Status:</span>
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-100 rounded flex items-center gap-1">
                    <FiCheck /> LEGALLY AGREED
                  </span>
                </div>
                {/^https?:\/\//i.test(selectedVendor.vendor.website || '') && (
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-500 font-medium">Website/Portfolio:</span>
                    <a
                      href={selectedVendor.vendor.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 font-semibold hover:underline flex items-center gap-0.5"
                    >
                      Visit site <FiExternalLink className="text-[10px]" />
                    </a>
                  </div>
                )}
                {selectedVendor.vendor.description && (
                  <div className="text-xs pt-1 border-t border-gray-200/50">
                    <p className="text-gray-500 font-medium">Catalog Description:</p>
                    <p className="text-gray-600 mt-1 italic leading-relaxed">{selectedVendor.vendor.description}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Dynamic Commission Split Editor */}
            <div className="border-t border-gray-100 pt-5 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FiDollarSign /> Dynamic Revenue splits
                </h3>
                <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">
                  Rate: {commissionRate}% / {100 - commissionRate}%
                </span>
              </div>

              <div className="space-y-3 bg-indigo-50/20 border border-indigo-100/50 rounded-xl p-4">
                <div>
                  <div className="flex justify-between text-xs font-medium text-gray-500 mb-1">
                    <span>Platform Share (Takes)</span>
                    <span>Partner Share (Receives)</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={commissionRate}
                    onChange={(e) => setCommissionRate(parseInt(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                  <div className="flex justify-between text-sm font-bold text-gray-800 mt-1">
                    <span>{commissionRate}%</span>
                    <span>{100 - commissionRate}%</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveCommission}
                  disabled={savingCommission}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition-colors text-xs disabled:opacity-50"
                >
                  {savingCommission ? 'Saving rate...' : 'Save Commission Split'}
                </button>
              </div>
            </div>

            {/* Books Submitted */}
            <div className="border-t border-gray-100 pt-5 space-y-3">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <FiBookOpen /> Partner Books ({selectedVendor.books?.length || 0})
              </h3>
              {selectedVendor.books?.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No books uploaded yet.</p>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-2 border border-gray-100 rounded-xl p-2 bg-gray-50">
                  {selectedVendor.books.map((b) => (
                    <div key={b._id} className="flex justify-between items-center p-2 bg-white rounded-lg border border-gray-100 text-xs">
                      <div className="font-semibold text-gray-900 truncate max-w-[200px]" title={b.title}>
                        {b.title}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-500 font-medium">
                          {b.isFree ? 'Free' : `₹${(b.price / 100).toFixed(2)}`}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-[4px] font-bold text-[9px] uppercase ${
                          b.approvalStatus === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {b.approvalStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending actions in detail view */}
            {selectedVendor.vendor.status === 'pending' && (
              <div className="flex gap-3 pt-3 border-t border-gray-100">
                <button
                  onClick={() => handleReject(selectedVendor.vendor._id)}
                  className="flex-1 py-2.5 border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
                >
                  <FiX /> Reject Application
                </button>
                <button
                  onClick={() => handleApprove(selectedVendor.vendor._id)}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
                >
                  <FiCheck /> Approve Partner
                </button>
              </div>
            )}
            {selectedVendor.vendor.status === 'approved' && (
              <button
                onClick={() => handleSuspend(selectedVendor.vendor._id)}
                className="w-full py-2.5 border border-zinc-300 hover:bg-zinc-50 text-zinc-700 font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
              >
                <FiSlash /> Suspend Account
              </button>
            )}
            {(selectedVendor.vendor.status === 'suspended' || selectedVendor.vendor.status === 'rejected') && (
              <button
                onClick={() => handleRestore(selectedVendor.vendor._id)}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
              >
                <FiRefreshCw /> Restore & Re-approve Account
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminVendorsPage;
