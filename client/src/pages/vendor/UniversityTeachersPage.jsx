import { useState, useEffect } from 'react';
import { getTeachers, inviteTeacher, updateTeacher, removeTeacher, getTeacherActivity } from '../../api/universityApi';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { 
  FiPlus, FiUserCheck, FiUserX, FiTrash2, FiMail, FiSearch, FiBookOpen, 
  FiUsers, FiClock, FiActivity, FiX, FiCheck, FiChevronRight, FiPhone 
} from 'react-icons/fi';

const UniversityTeachersPage = () => {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [activeTab, setActiveTab] = useState('books'); // 'books' or 'students'
  const [teacherActivity, setTeacherActivity] = useState({ books: [], studentProgress: [] });
  const [activityLoading, setActivityLoading] = useState(false);
  
  // Search and Modal states
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', name: '', phone: '', department: '', designation: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchTeachers = async (autoSelectId = null) => {
    try {
      const res = await getTeachers();
      const list = res.data.data.teachers || [];
      setTeachers(list);
      
      // Auto-select a teacher if requested or default to first one
      if (list.length > 0) {
        if (autoSelectId) {
          const match = list.find(t => t._id === autoSelectId);
          if (match) setSelectedTeacher(match);
        } else if (!selectedTeacher) {
          setSelectedTeacher(list[0]);
        } else {
          // Keep selection updated
          const match = list.find(t => t._id === selectedTeacher._id);
          if (match) setSelectedTeacher(match);
        }
      } else {
        setSelectedTeacher(null);
      }
    } catch { 
      toast.error('Failed to load teachers'); 
    } finally { 
      setLoading(false); 
    }
  };

  useEffect(() => { 
    fetchTeachers(); 
  }, []);

  // Fetch teacher activity when selection changes
  useEffect(() => {
    if (selectedTeacher) {
      const fetchActivity = async () => {
        setActivityLoading(true);
        try {
          const res = await getTeacherActivity(selectedTeacher._id);
          setTeacherActivity(res.data.data || { books: [], studentProgress: [] });
        } catch {
          toast.error('Failed to load teacher metrics');
        } finally {
          setActivityLoading(false);
        }
      };
      fetchActivity();
    } else {
      setTeacherActivity({ books: [], studentProgress: [] });
    }
  }, [selectedTeacher]);

  const handleInvite = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await inviteTeacher(inviteForm);
      toast.success('Teacher invited! Login credentials sent via email.');
      setInviteModalOpen(false);
      setInviteForm({ email: '', name: '', phone: '', department: '', designation: '' });
      // Fetch and auto-select newly invited teacher
      const newTeacherId = res.data?.data?.teacher?.id;
      fetchTeachers(newTeacherId);
    } catch (err) { 
      toast.error(err.response?.data?.message || 'Failed to invite teacher'); 
    } finally { 
      setSubmitting(false); 
    }
  };

  const handleToggleStatus = async (teacher) => {
    const newStatus = teacher.status === 'active' ? 'inactive' : 'active';
    try {
      await updateTeacher(teacher._id, { status: newStatus });
      toast.success(`Teacher ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
      fetchTeachers(teacher._id);
    } catch (err) { 
      toast.error(err.response?.data?.message || 'Failed to update status'); 
    }
  };

  const handleRemove = async (teacher) => {
    if (!confirm(`Are you sure you want to remove ${teacher.name}? Their uploaded books will remain associated with the university.`)) return;
    try {
      await removeTeacher(teacher._id);
      toast.success('Teacher account removed');
      setSelectedTeacher(null);
      fetchTeachers();
    } catch (err) { 
      toast.error(err.response?.data?.message || 'Failed to remove teacher'); 
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Filter teachers list by search query
  const filteredTeachers = teachers.filter(t => 
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.department && t.department.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (loading) return <Loader />;

  return (
    <div className="max-w-[1600px] mx-auto px-4 py-8">
      {/* Upper stats / Title bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">University Teachers</h1>
          <p className="text-slate-500 mt-1">Manage institutional educators, monitor their uploaded curricula, and track student reading activities.</p>
        </div>
        <button 
          onClick={() => setInviteModalOpen(true)}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 shadow-md shadow-indigo-100 hover:shadow-lg transition-all duration-200 cursor-pointer"
        >
          <FiPlus className="w-5 h-5" /> Invite Teacher
        </button>
      </div>

      {teachers.length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-2xl p-12 text-center shadow-sm">
          <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <FiMail className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-950 mb-1">No Teachers Invited Yet</h3>
          <p className="text-slate-500 max-w-sm mx-auto mb-6">Invite academic staff members to start publishing stream courses, textbook references, and reading tracking logs.</p>
          <button 
            onClick={() => setInviteModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            <FiPlus /> Send First Invitation
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left panel: Teachers List */}
          <div className="lg:col-span-5 bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden flex flex-col max-h-[calc(100vh-180px)]">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input 
                  type="text" 
                  placeholder="Search by name, email, department..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                />
              </div>
            </div>

            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {filteredTeachers.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">No teachers found matching your search.</div>
              ) : (
                filteredTeachers.map((t) => {
                  const isSelected = selectedTeacher && selectedTeacher._id === t._id;
                  const initials = t.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
                  const statusColors = {
                    active: 'bg-emerald-500',
                    inactive: 'bg-amber-500',
                    removed: 'bg-rose-500'
                  };
                  
                  return (
                    <div 
                      key={t._id}
                      onClick={() => setSelectedTeacher(t)}
                      className={`p-4 flex items-center gap-4 cursor-pointer transition-all ${
                        isSelected 
                          ? 'bg-indigo-50/40 border-l-4 border-indigo-600' 
                          : 'hover:bg-slate-50 border-l-4 border-transparent'
                      }`}
                    >
                      {/* Avatar */}
                      <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 font-bold flex items-center justify-center shrink-0 shadow-sm relative">
                        {initials}
                        <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${statusColors[t.status] || 'bg-slate-400'}`}></span>
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-semibold text-slate-900 truncate text-sm">{t.name}</h4>
                          <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full shrink-0">
                            {t.totalBooks || 0} books
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate">{t.designation || 'Faculty'} &bull; {t.department || 'General'}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{t.email}</p>
                      </div>

                      <FiChevronRight className="w-5 h-5 text-slate-300 shrink-0" />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right panel: Details & Activities */}
          <div className="lg:col-span-7 bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden min-h-[500px]">
            {selectedTeacher ? (
              <div className="flex flex-col h-full">
                {/* Details Header */}
                <div className="p-6 border-b border-slate-100 bg-slate-50/30">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <h2 className="text-2xl font-bold text-slate-900">{selectedTeacher.name}</h2>
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider ${
                          selectedTeacher.status === 'active' 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                            : selectedTeacher.status === 'inactive'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}>
                          {selectedTeacher.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500 mt-1">{selectedTeacher.designation || 'Academic Instructor'} &bull; {selectedTeacher.department || 'Department unassigned'}</p>
                    </div>
                    
                    {selectedTeacher.status !== 'removed' && (
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => handleToggleStatus(selectedTeacher)}
                          title={selectedTeacher.status === 'active' ? 'Deactivate Account' : 'Activate Account'}
                          className={`flex items-center justify-center p-2 rounded-xl border transition-all ${
                            selectedTeacher.status === 'active' 
                              ? 'bg-white border-amber-200 text-amber-600 hover:bg-amber-50' 
                              : 'bg-white border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          {selectedTeacher.status === 'active' ? <FiUserX className="w-5 h-5" /> : <FiUserCheck className="w-5 h-5" />}
                        </button>
                        <button 
                          onClick={() => handleRemove(selectedTeacher)}
                          title="Remove Teacher"
                          className="flex items-center justify-center p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 bg-white transition-all"
                        >
                          <FiTrash2 className="w-5 h-5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Extended details grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100 text-sm">
                    <div className="flex items-center gap-2.5 text-slate-600">
                      <FiMail className="text-slate-400 shrink-0" />
                      <span className="truncate">{selectedTeacher.email}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-600">
                      <FiPhone className="text-slate-400 shrink-0" />
                      <span>{selectedTeacher.phone || 'No phone record'}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-600">
                      <FiActivity className="text-slate-400 shrink-0" />
                      <span>Joined {formatDate(selectedTeacher.acceptedAt || selectedTeacher.invitedAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Tabs */}
                <div className="border-b border-slate-100 flex">
                  <button 
                    onClick={() => setActiveTab('books')}
                    className={`flex-1 py-4 px-6 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
                      activeTab === 'books' 
                        ? 'border-indigo-600 text-indigo-600' 
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <FiBookOpen className="w-4 h-4" /> Uploaded Books ({teacherActivity.books.length})
                  </button>
                  <button 
                    onClick={() => setActiveTab('students')}
                    className={`flex-1 py-4 px-6 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
                      activeTab === 'students' 
                        ? 'border-indigo-600 text-indigo-600' 
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <FiUsers className="w-4 h-4" /> Student Tracking ({teacherActivity.studentProgress.length})
                  </button>
                </div>

                {/* Tab content panel */}
                <div className="p-6 min-h-[300px]">
                  {activityLoading ? (
                    <div className="flex flex-col items-center justify-center py-16">
                      <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                      <p className="text-slate-400 text-sm mt-3 font-medium">Fetching teacher records...</p>
                    </div>
                  ) : activeTab === 'books' ? (
                    // Books Tab
                    teacherActivity.books.length === 0 ? (
                      <div className="text-center py-16 text-slate-400">
                        <FiBookOpen className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                        <p className="text-sm font-medium">This teacher hasn't uploaded any curriculum books yet.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-slate-600 text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 text-slate-400 font-semibold">
                              <th className="pb-3 font-medium">Book Details</th>
                              <th className="pb-3 font-medium">Stream/Semester</th>
                              <th className="pb-3 font-medium">Visibility</th>
                              <th className="pb-3 font-medium">Date Uploaded</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {teacherActivity.books.map((b) => (
                              <tr key={b._id} className="hover:bg-slate-50/50">
                                <td className="py-4">
                                  <div>
                                    <div className="font-semibold text-slate-900">{b.title}</div>
                                    <div className="text-xs text-slate-400">{b.totalPages} pages &bull; {b.category?.name || 'Curriculum'}</div>
                                  </div>
                                </td>
                                <td className="py-4">
                                  <div className="text-xs">
                                    <div className="font-medium text-slate-700">{b.stream?.name || '-'}</div>
                                    <div className="text-slate-400">Sem {b.semester?.number || '-'} &bull; {b.course?.code || '-'}</div>
                                  </div>
                                </td>
                                <td className="py-4">
                                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                                    b.visibility === 'public_free' 
                                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                      : b.visibility === 'public_paid'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                                  }`}>
                                    {b.visibility.replace('_', ' ')}
                                  </span>
                                </td>
                                <td className="py-4 text-xs text-slate-500">
                                  {formatDate(b.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )
                  ) : (
                    // Student Tracking Tab
                    teacherActivity.studentProgress.length === 0 ? (
                      <div className="text-center py-16 text-slate-400">
                        <FiUsers className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                        <p className="text-sm font-medium">No student reading progress logged for this teacher's books.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-slate-600 text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 text-slate-400 font-semibold">
                              <th className="pb-3 font-medium">Student</th>
                              <th className="pb-3 font-medium">Book</th>
                              <th className="pb-3 font-medium">Progress</th>
                              <th className="pb-3 font-medium">Reading Time</th>
                              <th className="pb-3 font-medium">Last Active</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {teacherActivity.studentProgress.map((p, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/50">
                                <td className="py-4">
                                  <div>
                                    <div className="font-semibold text-slate-900">{p.student.name}</div>
                                    <div className="text-[11px] text-slate-400 truncate max-w-[140px]">{p.student.email}</div>
                                  </div>
                                </td>
                                <td className="py-4">
                                  <div className="font-medium text-slate-700 max-w-[160px] truncate" title={p.book.title}>
                                    {p.book.title}
                                  </div>
                                </td>
                                <td className="py-4">
                                  <div className="w-24">
                                    <div className="flex justify-between text-xs text-slate-500 mb-1">
                                      <span>{p.progressPercentage}%</span>
                                      <span>{p.lastPageRead}/{p.book.totalPages}</span>
                                    </div>
                                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                                      <div 
                                        className={`h-full rounded-full ${p.isCompleted ? 'bg-emerald-500' : 'bg-indigo-600'}`}
                                        style={{ width: `${p.progressPercentage}%` }}
                                      ></div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-4">
                                  <div className="flex items-center gap-1 text-slate-700">
                                    <FiClock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span className="font-medium">{p.totalReadingMinutes}m</span>
                                    <span className="text-[10px] text-slate-400">({p.sessionCount} sess)</span>
                                  </div>
                                </td>
                                <td className="py-4 text-xs text-slate-500">
                                  {formatDate(p.lastReadAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
                <FiUsers className="w-16 h-16 text-slate-200 mb-4" />
                <h3 className="text-lg font-bold text-slate-800">No Teacher Selected</h3>
                <p className="text-slate-500 max-w-sm mt-1">Select a faculty instructor from the list on the left to monitor uploaded textbooks and track student reading activities.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Invite Modal Overlay */}
      {inviteModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 rounded-2xl shadow-xl max-w-lg w-full overflow-hidden transform transition-all duration-300">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FiMail className="text-indigo-600" /> Invite Academic Teacher
              </h3>
              <button 
                onClick={() => setInviteModalOpen(false)}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 transition"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInvite} className="p-6 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Email Address *</label>
                  <input 
                    type="email" 
                    value={inviteForm.email} 
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none" 
                    required 
                    placeholder="teacher@university.edu"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Full Name *</label>
                  <input 
                    type="text" 
                    value={inviteForm.name} 
                    onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none" 
                    required 
                    placeholder="Dr. Sarah Jenkins"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Phone Number</label>
                  <input 
                    type="text" 
                    value={inviteForm.phone} 
                    onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none" 
                    placeholder="+1 (555) 019-2834"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Department</label>
                  <input 
                    type="text" 
                    value={inviteForm.department} 
                    onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none" 
                    placeholder="Computer Science"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">Designation</label>
                  <input 
                    type="text" 
                    value={inviteForm.designation} 
                    onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none" 
                    placeholder="Senior Associate Professor"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 mt-4 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setInviteModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={submitting}
                  className="px-5 py-2.5 bg-indigo-600 text-white font-semibold text-sm rounded-xl hover:bg-indigo-700 disabled:opacity-50 shadow-md shadow-indigo-100 transition cursor-pointer"
                >
                  {submitting ? 'Sending Invite...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UniversityTeachersPage;
