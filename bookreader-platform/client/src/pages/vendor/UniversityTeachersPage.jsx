import { useState, useEffect } from 'react';
import { getTeachers, inviteTeacher, updateTeacher, removeTeacher } from '../../api/universityApi';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { FiPlus, FiUserCheck, FiUserX, FiTrash2, FiMail } from 'react-icons/fi';

const UniversityTeachersPage = () => {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', name: '', phone: '', department: '', designation: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchTeachers = async () => {
    try {
      const res = await getTeachers();
      setTeachers(res.data.data.teachers);
    } catch { toast.error('Failed to load teachers'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchTeachers(); }, []);

  const handleInvite = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await inviteTeacher(inviteForm);
      toast.success('Teacher invited! Login credentials sent via email.');
      setShowInviteForm(false);
      setInviteForm({ email: '', name: '', phone: '', department: '', designation: '' });
      fetchTeachers();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to invite teacher'); }
    finally { setSubmitting(false); }
  };

  const handleToggleStatus = async (teacher) => {
    const newStatus = teacher.status === 'active' ? 'inactive' : 'active';
    try {
      await updateTeacher(teacher._id, { status: newStatus });
      toast.success(`Teacher ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
      fetchTeachers();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleRemove = async (id) => {
    if (!confirm('Remove this teacher? Their books will remain under the university.')) return;
    try {
      await removeTeacher(id);
      toast.success('Teacher removed');
      fetchTeachers();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  if (loading) return <Loader />;

  const statusColor = { active: 'bg-green-100 text-green-700', inactive: 'bg-yellow-100 text-yellow-700', removed: 'bg-red-100 text-red-700' };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Teachers</h1>
        <button onClick={() => setShowInviteForm(!showInviteForm)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
          <FiPlus /> Invite Teacher
        </button>
      </div>

      {/* Invite Form */}
      {showInviteForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Invite New Teacher</h2>
          <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
              <input type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
              <input type="text" value={inviteForm.name} onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input type="text" value={inviteForm.phone} onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="+919876543210" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
              <input type="text" value={inviteForm.department} onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="Computer Science" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Designation</label>
              <input type="text" value={inviteForm.designation} onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="Professor" />
            </div>
            <div className="flex items-end gap-2">
              <button type="submit" disabled={submitting}
                className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                {submitting ? 'Sending...' : 'Send Invitation'}
              </button>
              <button type="button" onClick={() => setShowInviteForm(false)}
                className="px-4 py-2 bg-gray-100 text-gray-600 text-sm rounded-lg hover:bg-gray-200">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Teachers List */}
      {teachers.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <FiMail className="text-4xl text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No teachers yet. Invite your first teacher to start uploading content.</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="text-left text-gray-500 border-b bg-gray-50">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Books</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {teachers.map((t) => (
                  <tr key={t._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {t.name}
                      {t.designation && <span className="block text-xs text-gray-400">{t.designation}</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{t.email}</td>
                    <td className="px-4 py-3 text-gray-600">{t.department || '-'}</td>
                    <td className="px-4 py-3">{t.totalBooks}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[t.status]}`}>{t.status}</span>
                    </td>
                    <td className="px-4 py-3">
                      {t.status !== 'removed' && (
                        <div className="flex items-center gap-1">
                          <button onClick={() => handleToggleStatus(t)} title={t.status === 'active' ? 'Deactivate' : 'Activate'}
                            className={`p-1.5 rounded ${t.status === 'active' ? 'text-yellow-600 hover:bg-yellow-50' : 'text-green-600 hover:bg-green-50'}`}>
                            {t.status === 'active' ? <FiUserX /> : <FiUserCheck />}
                          </button>
                          <button onClick={() => handleRemove(t._id)} title="Remove"
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded"><FiTrash2 /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default UniversityTeachersPage;
