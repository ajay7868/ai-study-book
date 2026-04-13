import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadTeacherBook, getTeacherStreams, getTeacherSemesters, getTeacherCourses } from '../../api/teacherApi';
import { getCategories } from '../../api/categoryApi';
import toast from 'react-hot-toast';

const TeacherUploadPage = () => {
  const [form, setForm] = useState({
    title: '', author: '', description: '', category: '',
    visibility: 'private', stream: '', semester: '', course: '',
    previewPages: '5',
  });
  const [pdfFile, setPdfFile] = useState(null);
  const [coverImage, setCoverImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [streams, setStreams] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    getCategories().then((res) => setCategories(res.data.data.categories || [])).catch(() => {});
    getTeacherStreams().then((res) => setStreams(res.data.data.streams || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (form.stream) {
      getTeacherSemesters(form.stream).then((res) => setSemesters(res.data.data.semesters || [])).catch(() => {});
      setForm((f) => ({ ...f, semester: '', course: '' }));
      setCourses([]);
    }
  }, [form.stream]);

  useEffect(() => {
    if (form.semester) {
      getTeacherCourses(form.semester).then((res) => setCourses(res.data.data.courses || [])).catch(() => {});
      setForm((f) => ({ ...f, course: '' }));
    }
  }, [form.semester]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pdfFile) { toast.error('PDF file is required'); return; }
    if (!form.category) { toast.error('Category is required'); return; }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('pdfFile', pdfFile);
      if (coverImage) formData.append('coverImage', coverImage);
      Object.entries(form).forEach(([key, val]) => { if (val) formData.append(key, val); });

      await uploadTeacherBook(formData);
      toast.success('Book uploaded! Pending approval.');
      navigate('/teacher/books');
    } catch (err) { toast.error(err.response?.data?.message || 'Upload failed'); }
    finally { setLoading(false); }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Upload Book</h1>

      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Book Title *</label>
            <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Author</label>
            <input type="text" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="Defaults to your name" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" required>
              <option value="">Select category</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" rows={3} />
          </div>

          {/* Curriculum selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Stream</label>
            <select value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              <option value="">Select stream</option>
              {streams.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Semester</label>
            <select value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" disabled={!form.stream}>
              <option value="">Select semester</option>
              {semesters.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Course</label>
            <select value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" disabled={!form.semester}>
              <option value="">Select course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.code ? `${c.code} - ` : ''}{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Visibility</label>
            <select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              <option value="private">Private (University students only)</option>
              <option value="public_free">Public Free (Everyone)</option>
            </select>
          </div>

          {/* Files */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">PDF File *</label>
            <input type="file" accept=".pdf" onChange={(e) => setPdfFile(e.target.files[0])}
              className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Cover Image</label>
            <input type="file" accept="image/*" onChange={(e) => setCoverImage(e.target.files[0])}
              className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-gray-50 file:text-gray-700 hover:file:bg-gray-100" />
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button type="submit" disabled={loading}
            className="px-6 py-2.5 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 disabled:opacity-50">
            {loading ? 'Uploading...' : 'Upload Book'}
          </button>
          <button type="button" onClick={() => navigate('/teacher/books')}
            className="px-6 py-2.5 bg-gray-100 text-gray-600 text-sm font-medium rounded-lg hover:bg-gray-200">Cancel</button>
        </div>
      </form>
    </div>
  );
};

export default TeacherUploadPage;
