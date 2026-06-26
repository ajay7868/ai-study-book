import { useState, useEffect } from 'react';
import {
  getStreams, createStream, updateStream, deleteStream,
  getSemesters, createSemester, deleteSemester,
  getCourses, createCourse, deleteCourse,
} from '../../api/universityApi';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import {
  FiPlus, FiEdit2, FiTrash2, FiChevronRight,
  FiBookOpen, FiBookmark, FiFolder, FiX, FiInfo,
} from 'react-icons/fi';

const UniversityCurriculumPage = () => {
  const [streams, setStreams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeStreamId, setActiveStreamId] = useState(null);
  const [activeSemesterId, setActiveSemesterId] = useState(null);
  const [semesters, setSemesters] = useState({});
  const [courses, setCourses] = useState({});

  // Modals visibility states
  const [showStreamModal, setShowStreamModal] = useState(false);
  const [showSemModal, setShowSemModal] = useState(false);
  const [showCourseModal, setShowCourseModal] = useState(false);

  // Form input states
  const [streamForm, setStreamForm] = useState({ name: '', description: '' });
  const [editingStreamId, setEditingStreamId] = useState(null);
  const [semForm, setSemForm] = useState({ name: '', number: '' });
  const [courseForm, setCourseForm] = useState({ name: '', code: '', description: '' });

  const fetchStreamsList = async () => {
    try {
      const res = await getStreams();
      setStreams(res.data.data.streams);
    } catch {
      toast.error('Failed to load streams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStreamsList();
  }, []);

  const fetchSemestersList = async (streamId) => {
    try {
      const res = await getSemesters(streamId);
      setSemesters((prev) => ({ ...prev, [streamId]: res.data.data.semesters }));
    } catch {
      toast.error('Failed to load semesters');
    }
  };

  const fetchCoursesList = async (semesterId) => {
    try {
      const res = await getCourses(semesterId);
      setCourses((prev) => ({ ...prev, [semesterId]: res.data.data.courses }));
    } catch {
      toast.error('Failed to load courses');
    }
  };

  const handleSelectStream = (streamId) => {
    setActiveStreamId(streamId);
    setActiveSemesterId(null);
    if (!semesters[streamId]) {
      fetchSemestersList(streamId);
    }
  };

  const handleSelectSemester = (semId) => {
    setActiveSemesterId(semId);
    if (!courses[semId]) {
      fetchCoursesList(semId);
    }
  };

  // Stream Actions
  const handleSaveStream = async (e) => {
    e.preventDefault();
    try {
      if (editingStreamId) {
        await updateStream(editingStreamId, streamForm);
        toast.success('Stream updated successfully');
      } else {
        await createStream(streamForm);
        toast.success('Stream created successfully');
      }
      setShowStreamModal(false);
      setEditingStreamId(null);
      setStreamForm({ name: '', description: '' });
      fetchStreamsList();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save stream');
    }
  };

  const handleDeleteStream = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Deactivate this stream and all its associated semesters/courses?')) return;
    try {
      await deleteStream(id);
      toast.success('Stream deactivated');
      if (activeStreamId === id) {
        setActiveStreamId(null);
        setActiveSemesterId(null);
      }
      fetchStreamsList();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to deactivate stream');
    }
  };

  // Semester Actions
  const handleSaveSemester = async (e) => {
    e.preventDefault();
    if (!activeStreamId) return;
    try {
      await createSemester(activeStreamId, semForm);
      toast.success('Semester created successfully');
      setShowSemModal(false);
      setSemForm({ name: '', number: '' });
      fetchSemestersList(activeStreamId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create semester');
    }
  };

  const handleDeleteSemester = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Deactivate this semester and its child courses?')) return;
    try {
      await deleteSemester(id);
      toast.success('Semester deactivated');
      if (activeSemesterId === id) {
        setActiveSemesterId(null);
      }
      fetchSemestersList(activeStreamId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to deactivate semester');
    }
  };

  // Course Actions
  const handleSaveCourse = async (e) => {
    e.preventDefault();
    if (!activeSemesterId) return;
    try {
      await createCourse(activeSemesterId, courseForm);
      toast.success('Course created successfully');
      setShowCourseModal(false);
      setCourseForm({ name: '', code: '', description: '' });
      fetchCoursesList(activeSemesterId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create course');
    }
  };

  const handleDeleteCourse = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Deactivate this course?')) return;
    try {
      await deleteCourse(id);
      toast.success('Course deactivated');
      fetchCoursesList(activeSemesterId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to deactivate course');
    }
  };

  if (loading) return <Loader />;

  const activeStream = streams.find((s) => s._id === activeStreamId);
  const activeSemesterList = semesters[activeStreamId] || [];
  const activeSemester = activeSemesterList.find((sem) => sem._id === activeSemesterId);
  const activeCourseList = courses[activeSemesterId] || [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Curriculum Command Center</h1>
          <p className="text-sm text-gray-500 mt-1">Structure university degree streams, semesters, and course syllabus branches.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        {/* COLUMN 1: STREAMS */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4 min-h-[500px]">
          <div className="flex justify-between items-center pb-3 border-b border-gray-100">
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
              <FiFolder /> Degree Streams ({streams.length})
            </h2>
            <button
              onClick={() => {
                setEditingStreamId(null);
                setStreamForm({ name: '', description: '' });
                setShowStreamModal(true);
              }}
              className="p-1.5 text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-150 rounded-lg transition-all"
              title="Add Stream"
            >
              <FiPlus />
            </button>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {streams.length === 0 ? (
              <p className="text-xs text-gray-400 italic text-center py-8">No streams created yet.</p>
            ) : (
              streams.map((stream) => (
                <div
                  key={stream._id}
                  onClick={() => handleSelectStream(stream._id)}
                  className={`flex justify-between items-center p-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                    activeStreamId === stream._id
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-900 shadow-sm'
                      : 'bg-gray-50 border-gray-100 text-gray-700 hover:bg-gray-100/70'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate">{stream.name}</p>
                    {stream.description && (
                      <p className="text-[10px] text-gray-400 mt-0.5 truncate max-w-[170px] font-normal">
                        {stream.description}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setEditingStreamId(stream._id);
                        setStreamForm({ name: stream.name, description: stream.description });
                        setShowStreamModal(true);
                      }}
                      className="p-1 text-gray-400 hover:text-indigo-600 transition-colors"
                      title="Edit Stream"
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      onClick={(e) => handleDeleteStream(e, stream._id)}
                      className="p-1 text-gray-400 hover:text-rose-600 transition-colors"
                      title="Deactivate Stream"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* COLUMN 2: SEMESTERS */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4 min-h-[500px]">
          <div className="flex justify-between items-center pb-3 border-b border-gray-100">
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
              <FiBookmark /> Semesters ({activeStream ? activeSemesterList.length : 0})
            </h2>
            {activeStreamId && (
              <button
                onClick={() => {
                  setSemForm({ name: '', number: '' });
                  setShowSemModal(true);
                }}
                className="p-1.5 text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-150 rounded-lg transition-all"
                title="Add Semester"
              >
                <FiPlus />
              </button>
            )}
          </div>

          {!activeStreamId ? (
            <div className="text-center py-16 text-gray-400 flex flex-col items-center gap-2">
              <FiInfo className="text-xl" />
              <p className="text-xs font-medium">Select a degree stream on the left to review its semesters.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {activeSemesterList.length === 0 ? (
                <p className="text-xs text-gray-400 italic text-center py-8">No semesters added to this stream.</p>
              ) : (
                activeSemesterList.map((sem) => (
                  <div
                    key={sem._id}
                    onClick={() => handleSelectSemester(sem._id)}
                    className={`flex justify-between items-center p-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                      activeSemesterId === sem._id
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-900 shadow-sm animate-pulse-glow'
                        : 'bg-gray-50 border-gray-100 text-gray-700 hover:bg-gray-100/70'
                    }`}
                  >
                    <span>{sem.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={(e) => handleDeleteSemester(e, sem._id)}
                        className="p-1 text-gray-400 hover:text-rose-600 transition-colors"
                        title="Deactivate Semester"
                      >
                        <FiTrash2 className="text-[11px]" />
                      </button>
                      <FiChevronRight className="text-gray-400" />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* COLUMN 3: COURSES */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4 min-h-[500px]">
          <div className="flex justify-between items-center pb-3 border-b border-gray-100">
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
              <FiBookOpen /> Courses ({activeSemester ? activeCourseList.length : 0})
            </h2>
            {activeSemesterId && (
              <button
                onClick={() => {
                  setCourseForm({ name: '', code: '', description: '' });
                  setShowCourseModal(true);
                }}
                className="p-1.5 text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-150 rounded-lg transition-all"
                title="Add Course"
              >
                <FiPlus />
              </button>
            )}
          </div>

          {!activeSemesterId ? (
            <div className="text-center py-16 text-gray-400 flex flex-col items-center gap-2">
              <FiInfo className="text-xl" />
              <p className="text-xs font-medium">Select a semester in the center column to manage syllabus courses.</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {activeCourseList.length === 0 ? (
                <p className="text-xs text-gray-400 italic text-center py-8">No syllabus courses created.</p>
              ) : (
                activeCourseList.map((course) => (
                  <div
                    key={course._id}
                    className="p-3 bg-gray-50 border border-gray-100 rounded-xl space-y-2 shadow-sm text-xs font-semibold relative group hover:border-indigo-100"
                  >
                    <button
                      onClick={(e) => handleDeleteCourse(e, course._id)}
                      className="absolute top-2.5 right-2.5 p-1 text-gray-400 hover:text-rose-600 rounded-lg hover:bg-gray-100 transition-all opacity-0 group-hover:opacity-100"
                      title="Deactivate Course"
                    >
                      <FiTrash2 className="text-[11px]" />
                    </button>
                    <div>
                      {course.code && (
                        <span className="inline-block px-2 py-0.5 bg-indigo-50 border border-indigo-100 text-[9px] font-bold text-indigo-700 rounded-md uppercase tracking-wider mb-1">
                          {course.code}
                        </span>
                      )}
                      <p className="text-gray-900 leading-tight pr-6">{course.name}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* STREAM CREATION MODAL */}
      {showStreamModal && (
        <div className="fixed inset-0 z-50 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 rounded-2xl shadow-xl w-full max-w-md p-6 relative animate-fade-in">
            <button
              onClick={() => setShowStreamModal(false)}
              className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-150 rounded-lg"
            >
              <FiX className="text-lg" />
            </button>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">
              {editingStreamId ? 'Edit Degree Stream' : 'Add Degree Stream'}
            </h3>
            <form onSubmit={handleSaveStream} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Stream Name *</label>
                <input
                  type="text"
                  placeholder="e.g. B.Tech Computer Science"
                  value={streamForm.name}
                  onChange={(e) => setStreamForm({ ...streamForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Description (optional)</label>
                <textarea
                  placeholder="Provide a brief scope of this program..."
                  value={streamForm.description}
                  onChange={(e) => setStreamForm({ ...streamForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  rows={3}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStreamModal(false)}
                  className="flex-1 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-600 font-bold rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-100"
                >
                  {editingStreamId ? 'Update Stream' : 'Create Stream'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SEMESTER CREATION MODAL */}
      {showSemModal && (
        <div className="fixed inset-0 z-50 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 rounded-2xl shadow-xl w-full max-w-sm p-6 relative animate-fade-in">
            <button
              onClick={() => setShowSemModal(false)}
              className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-150 rounded-lg"
            >
              <FiX className="text-lg" />
            </button>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">
              Add Semester
            </h3>
            <form onSubmit={handleSaveSemester} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Semester Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Semester 1"
                  value={semForm.name}
                  onChange={(e) => setSemForm({ ...semForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Semester Number *</label>
                <input
                  type="number"
                  placeholder="1"
                  value={semForm.number}
                  onChange={(e) => setSemForm({ ...semForm, number: e.target.value })}
                  min="1"
                  max="12"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSemModal(false)}
                  className="flex-1 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-600 font-bold rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-100"
                >
                  Add Semester
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COURSE CREATION MODAL */}
      {showCourseModal && (
        <div className="fixed inset-0 z-50 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 rounded-2xl shadow-xl w-full max-w-md p-6 relative animate-fade-in">
            <button
              onClick={() => setShowCourseModal(false)}
              className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-150 rounded-lg"
            >
              <FiX className="text-lg" />
            </button>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">
              Add Course
            </h3>
            <form onSubmit={handleSaveCourse} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Course Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Data Structures and Algorithms"
                  value={courseForm.name}
                  onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Course Code</label>
                <input
                  type="text"
                  placeholder="e.g. CS201"
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCourseModal(false)}
                  className="flex-1 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-600 font-bold rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-100"
                >
                  Add Course
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UniversityCurriculumPage;
