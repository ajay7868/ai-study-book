import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadVendorBook } from '../../api/vendorApi';
import { uploadUniversityBook, getStreams, getSemesters, getCourses } from '../../api/universityApi';
import BookForm from '../../components/admin/BookForm';
import toast from 'react-hot-toast';

const VendorUploadPage = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const vendor = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('vendor') || '{}'); } catch { return {}; }
  }, []);
  const isUniversity = vendor.businessType === 'institution';

  // University-specific state
  const [uniForm, setUniForm] = useState({ visibility: 'private', stream: '', semester: '', course: '' });
  const [streams, setStreams] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    if (isUniversity) {
      getStreams().then((res) => setStreams(res.data.data.streams || [])).catch(() => {});
    }
  }, [isUniversity]);

  useEffect(() => {
    if (uniForm.stream) {
      getSemesters(uniForm.stream).then((res) => setSemesters(res.data.data.semesters || [])).catch(() => {});
      setUniForm((f) => ({ ...f, semester: '', course: '' }));
      setCourses([]);
    }
  }, [uniForm.stream]);

  useEffect(() => {
    if (uniForm.semester) {
      getCourses(uniForm.semester).then((res) => setCourses(res.data.data.courses || [])).catch(() => {});
      setUniForm((f) => ({ ...f, course: '' }));
    }
  }, [uniForm.semester]);

  const handleSubmit = async (formData) => {
    setLoading(true);
    try {
      if (isUniversity) {
        // Append university-specific fields
        if (uniForm.visibility) formData.append('visibility', uniForm.visibility);
        if (uniForm.stream) formData.append('stream', uniForm.stream);
        if (uniForm.semester) formData.append('semester', uniForm.semester);
        if (uniForm.course) formData.append('course', uniForm.course);
        await uploadUniversityBook(formData);
        toast.success('Book uploaded successfully!');
      } else {
        await uploadVendorBook(formData);
        toast.success('Book uploaded! Pending admin approval.');
      }
      navigate('/vendor/books');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Upload Book</h1>
      <p className="text-sm text-gray-500 mb-6">
        {isUniversity ? 'Upload books for your university. Set visibility to control student access.' : 'Your book will be reviewed before going live. You earn 70% on every sale.'}
      </p>

      {isUniversity && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
          <h3 className="text-sm font-medium text-gray-700 mb-3">University Options</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Visibility</label>
              <select value={uniForm.visibility} onChange={(e) => setUniForm({ ...uniForm, visibility: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="private">Private (University only)</option>
                <option value="public_free">Public Free</option>
                <option value="public_paid">Public Paid</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Stream</label>
              <select value={uniForm.stream} onChange={(e) => setUniForm({ ...uniForm, stream: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                <option value="">Select stream</option>
                {streams.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Semester</label>
              <select value={uniForm.semester} onChange={(e) => setUniForm({ ...uniForm, semester: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" disabled={!uniForm.stream}>
                <option value="">Select semester</option>
                {semesters.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Course</label>
              <select value={uniForm.course} onChange={(e) => setUniForm({ ...uniForm, course: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" disabled={!uniForm.semester}>
                <option value="">Select course</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.code ? `${c.code} - ` : ''}{c.name}</option>)}
              </select>
            </div>
          </div>
        </div>
      )}

      <BookForm onSubmit={handleSubmit} loading={loading} />
    </div>
  );
};

export default VendorUploadPage;
