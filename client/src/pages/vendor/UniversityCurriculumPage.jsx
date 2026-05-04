import { useState, useEffect } from 'react';
import { getStreams, createStream, updateStream, deleteStream, getSemesters, createSemester, updateSemester, deleteSemester, getCourses, createCourse, updateCourse, deleteCourse } from '../../api/universityApi';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { FiPlus, FiEdit2, FiTrash2, FiChevronDown, FiChevronRight } from 'react-icons/fi';

const UniversityCurriculumPage = () => {
  const [streams, setStreams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedStream, setExpandedStream] = useState(null);
  const [expandedSemester, setExpandedSemester] = useState(null);
  const [semesters, setSemesters] = useState({});
  const [courses, setCourses] = useState({});

  // Form states
  const [showStreamForm, setShowStreamForm] = useState(false);
  const [streamForm, setStreamForm] = useState({ name: '', description: '' });
  const [editingStream, setEditingStream] = useState(null);

  const [showSemForm, setShowSemForm] = useState(null);
  const [semForm, setSemForm] = useState({ name: '', number: '' });

  const [showCourseForm, setShowCourseForm] = useState(null);
  const [courseForm, setCourseForm] = useState({ name: '', code: '', description: '' });

  const fetchStreams = async () => {
    try {
      const res = await getStreams();
      setStreams(res.data.data.streams);
    } catch { toast.error('Failed to load streams'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchStreams(); }, []);

  const fetchSemesters = async (streamId) => {
    try {
      const res = await getSemesters(streamId);
      setSemesters((prev) => ({ ...prev, [streamId]: res.data.data.semesters }));
    } catch { toast.error('Failed to load semesters'); }
  };

  const fetchCourses = async (semesterId) => {
    try {
      const res = await getCourses(semesterId);
      setCourses((prev) => ({ ...prev, [semesterId]: res.data.data.courses }));
    } catch { toast.error('Failed to load courses'); }
  };

  const toggleStream = (streamId) => {
    if (expandedStream === streamId) {
      setExpandedStream(null);
    } else {
      setExpandedStream(streamId);
      if (!semesters[streamId]) fetchSemesters(streamId);
    }
  };

  const toggleSemester = (semId) => {
    if (expandedSemester === semId) {
      setExpandedSemester(null);
    } else {
      setExpandedSemester(semId);
      if (!courses[semId]) fetchCourses(semId);
    }
  };

  // Stream CRUD
  const handleCreateStream = async (e) => {
    e.preventDefault();
    try {
      if (editingStream) {
        await updateStream(editingStream, streamForm);
        toast.success('Stream updated');
      } else {
        await createStream(streamForm);
        toast.success('Stream created');
      }
      setShowStreamForm(false);
      setEditingStream(null);
      setStreamForm({ name: '', description: '' });
      fetchStreams();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleDeleteStream = async (id) => {
    if (!confirm('Deactivate this stream and all its semesters/courses?')) return;
    try {
      await deleteStream(id);
      toast.success('Stream deactivated');
      fetchStreams();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  // Semester CRUD
  const handleCreateSemester = async (e, streamId) => {
    e.preventDefault();
    try {
      await createSemester(streamId, semForm);
      toast.success('Semester created');
      setShowSemForm(null);
      setSemForm({ name: '', number: '' });
      fetchSemesters(streamId);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleDeleteSemester = async (id, streamId) => {
    if (!confirm('Deactivate this semester?')) return;
    try {
      await deleteSemester(id);
      toast.success('Semester deactivated');
      fetchSemesters(streamId);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  // Course CRUD
  const handleCreateCourse = async (e, semId) => {
    e.preventDefault();
    try {
      await createCourse(semId, courseForm);
      toast.success('Course created');
      setShowCourseForm(null);
      setCourseForm({ name: '', code: '', description: '' });
      fetchCourses(semId);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleDeleteCourse = async (id, semId) => {
    if (!confirm('Deactivate this course?')) return;
    try {
      await deleteCourse(id);
      toast.success('Course deactivated');
      fetchCourses(semId);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Curriculum Management</h1>
        <button onClick={() => { setShowStreamForm(true); setEditingStream(null); setStreamForm({ name: '', description: '' }); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
          <FiPlus /> Add Stream
        </button>
      </div>

      {/* Stream Form */}
      {showStreamForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <form onSubmit={handleCreateStream} className="flex flex-col sm:flex-row gap-3">
            <input type="text" placeholder="Stream name (e.g. B.Tech CSE)" value={streamForm.name}
              onChange={(e) => setStreamForm({ ...streamForm, name: e.target.value })}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm" required />
            <input type="text" placeholder="Description (optional)" value={streamForm.description}
              onChange={(e) => setStreamForm({ ...streamForm, description: e.target.value })}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm" />
            <div className="flex gap-2">
              <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700">
                {editingStream ? 'Update' : 'Create'}
              </button>
              <button type="button" onClick={() => { setShowStreamForm(false); setEditingStream(null); }}
                className="px-4 py-2 bg-gray-100 text-gray-600 text-sm rounded-lg hover:bg-gray-200">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Streams Tree */}
      {streams.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <p className="text-gray-500">No streams yet. Create your first stream to organize your curriculum.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {streams.map((stream) => (
            <div key={stream._id} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              {/* Stream header */}
              <div className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50"
                onClick={() => toggleStream(stream._id)}>
                <div className="flex items-center gap-2">
                  {expandedStream === stream._id ? <FiChevronDown className="text-gray-400" /> : <FiChevronRight className="text-gray-400" />}
                  <span className="font-medium text-gray-900">{stream.name}</span>
                  {!stream.isActive && <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded">Inactive</span>}
                </div>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => { setEditingStream(stream._id); setStreamForm({ name: stream.name, description: stream.description }); setShowStreamForm(true); }}
                    className="p-1.5 text-gray-400 hover:text-blue-600"><FiEdit2 /></button>
                  <button onClick={() => handleDeleteStream(stream._id)}
                    className="p-1.5 text-gray-400 hover:text-red-600"><FiTrash2 /></button>
                </div>
              </div>

              {/* Semesters */}
              {expandedStream === stream._id && (
                <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium text-gray-600">Semesters</h3>
                    <button onClick={() => { setShowSemForm(stream._id); setSemForm({ name: '', number: '' }); }}
                      className="text-xs text-indigo-600 hover:text-indigo-700 flex items-center gap-1"><FiPlus /> Add Semester</button>
                  </div>

                  {showSemForm === stream._id && (
                    <form onSubmit={(e) => handleCreateSemester(e, stream._id)} className="flex gap-2 mb-3">
                      <input type="text" placeholder="Name (e.g. Semester 1)" value={semForm.name}
                        onChange={(e) => setSemForm({ ...semForm, name: e.target.value })}
                        className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm" required />
                      <input type="number" placeholder="Number" value={semForm.number} min="1" max="12"
                        onChange={(e) => setSemForm({ ...semForm, number: e.target.value })}
                        className="w-20 px-3 py-1.5 border border-gray-300 rounded-lg text-sm" required />
                      <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white text-sm rounded-lg">Add</button>
                      <button type="button" onClick={() => setShowSemForm(null)} className="px-3 py-1.5 text-gray-500 text-sm">Cancel</button>
                    </form>
                  )}

                  <div className="space-y-1">
                    {(semesters[stream._id] || []).map((sem) => (
                      <div key={sem._id}>
                        <div className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-white cursor-pointer"
                          onClick={() => toggleSemester(sem._id)}>
                          <div className="flex items-center gap-2">
                            {expandedSemester === sem._id ? <FiChevronDown className="text-gray-400 text-xs" /> : <FiChevronRight className="text-gray-400 text-xs" />}
                            <span className="text-sm text-gray-700">{sem.name}</span>
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); handleDeleteSemester(sem._id, stream._id); }}
                            className="p-1 text-gray-400 hover:text-red-600"><FiTrash2 className="text-xs" /></button>
                        </div>

                        {/* Courses */}
                        {expandedSemester === sem._id && (
                          <div className="ml-8 py-2 space-y-1">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-medium text-gray-500">Courses</span>
                              <button onClick={() => { setShowCourseForm(sem._id); setCourseForm({ name: '', code: '', description: '' }); }}
                                className="text-xs text-indigo-600 hover:text-indigo-700 flex items-center gap-1"><FiPlus /> Add Course</button>
                            </div>

                            {showCourseForm === sem._id && (
                              <form onSubmit={(e) => handleCreateCourse(e, sem._id)} className="flex gap-2 mb-2">
                                <input type="text" placeholder="Course name" value={courseForm.name}
                                  onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                                  className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm" required />
                                <input type="text" placeholder="Code" value={courseForm.code}
                                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                                  className="w-24 px-2 py-1 border border-gray-300 rounded text-sm" />
                                <button type="submit" className="px-3 py-1 bg-indigo-600 text-white text-xs rounded">Add</button>
                                <button type="button" onClick={() => setShowCourseForm(null)} className="px-3 py-1 text-gray-500 text-xs">Cancel</button>
                              </form>
                            )}

                            {(courses[sem._id] || []).length === 0 ? (
                              <p className="text-xs text-gray-400">No courses yet</p>
                            ) : (
                              (courses[sem._id] || []).map((course) => (
                                <div key={course._id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-gray-100">
                                  <span className="text-sm text-gray-600">
                                    {course.code && <span className="text-gray-400 mr-1">{course.code}</span>}
                                    {course.name}
                                  </span>
                                  <button onClick={() => handleDeleteCourse(course._id, sem._id)}
                                    className="p-1 text-gray-400 hover:text-red-600"><FiTrash2 className="text-xs" /></button>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                    {(semesters[stream._id] || []).length === 0 && (
                      <p className="text-xs text-gray-400 ml-3">No semesters yet</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default UniversityCurriculumPage;
