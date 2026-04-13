import { useState, useEffect } from 'react';
import { getInviteCodes, createInviteCode, updateInviteCode, deleteInviteCode } from '../../api/universityApi';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { FiPlus, FiCopy, FiToggleLeft, FiToggleRight, FiTrash2 } from 'react-icons/fi';

const UniversityInviteCodesPage = () => {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: '', label: '', maxUses: '', expiresAt: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchCodes = async () => {
    try {
      const res = await getInviteCodes();
      setCodes(res.data.data.inviteCodes);
    } catch { toast.error('Failed to load invite codes'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchCodes(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createInviteCode({
        code: form.code || undefined,
        label: form.label,
        maxUses: form.maxUses ? parseInt(form.maxUses) : 0,
        expiresAt: form.expiresAt || null,
      });
      toast.success('Invite code created');
      setShowForm(false);
      setForm({ code: '', label: '', maxUses: '', expiresAt: '' });
      fetchCodes();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSubmitting(false); }
  };

  const handleToggle = async (code) => {
    try {
      await updateInviteCode(code._id, { isActive: !code.isActive });
      toast.success(code.isActive ? 'Code deactivated' : 'Code activated');
      fetchCodes();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this invite code?')) return;
    try {
      await deleteInviteCode(id);
      toast.success('Invite code deleted');
      fetchCodes();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    toast.success('Code copied!');
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Access</h1>
          <p className="text-sm text-gray-500 mt-1">Create invite codes for students to access your private content</p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
          <FiPlus /> New Code
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 mb-6">
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Code (auto-generated if empty)</label>
              <input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm uppercase" placeholder="e.g. IITD2026" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Label</label>
              <input type="text" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="e.g. CSE 2026 Batch" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Max Uses (0 = unlimited)</label>
              <input type="number" value={form.maxUses} min="0" onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="0" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Expires At (optional)</label>
              <input type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            </div>
            <div className="flex items-end gap-2 sm:col-span-2">
              <button type="submit" disabled={submitting}
                className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                {submitting ? 'Creating...' : 'Create Code'}
              </button>
              <button type="button" onClick={() => setShowForm(false)}
                className="px-4 py-2 bg-gray-100 text-gray-600 text-sm rounded-lg hover:bg-gray-200">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Codes List */}
      {codes.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <p className="text-gray-500">No invite codes yet. Create one to let students access your private books.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {codes.map((code) => (
            <div key={code._id} className={`bg-white border rounded-xl p-4 ${code.isActive ? 'border-gray-200' : 'border-red-200 bg-red-50/30'}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-lg font-bold text-indigo-600">{code.code}</span>
                    <button onClick={() => copyCode(code.code)} className="p-1 text-gray-400 hover:text-gray-600"><FiCopy /></button>
                    {!code.isActive && <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded">Inactive</span>}
                  </div>
                  {code.label && <p className="text-sm text-gray-600 mb-1">{code.label}</p>}
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span>Used: {code.usedCount}{code.maxUses > 0 ? `/${code.maxUses}` : ''}</span>
                    {code.expiresAt && (
                      <span>Expires: {new Date(code.expiresAt).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => handleToggle(code)} title={code.isActive ? 'Deactivate' : 'Activate'}
                    className={`p-1.5 rounded ${code.isActive ? 'text-green-600 hover:bg-green-50' : 'text-gray-400 hover:bg-gray-100'}`}>
                    {code.isActive ? <FiToggleRight className="text-xl" /> : <FiToggleLeft className="text-xl" />}
                  </button>
                  <button onClick={() => handleDelete(code._id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded">
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default UniversityInviteCodesPage;
