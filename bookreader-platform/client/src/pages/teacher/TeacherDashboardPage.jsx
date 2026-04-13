import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getTeacherOverviewAnalytics } from '../../api/teacherApi';
import Loader from '../../components/common/Loader';
import { FiBook, FiEye } from 'react-icons/fi';

const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-5">
    <div className="flex items-center gap-3">
      <div className={`p-3 rounded-lg ${color}`}><Icon className="text-xl text-white" /></div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  </div>
);

const TeacherDashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const teacher = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('teacher') || '{}'); } catch { return {}; }
  }, []);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await getTeacherOverviewAnalytics();
        setStats(res.data.data.stats);
      } catch (err) {
        console.error('Dashboard load failed:', err);
      }
      finally { setLoading(false); }
    };
    fetch();
  }, []);

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Teacher Dashboard</h1>
          {teacher.universityName && (
            <p className="text-sm text-gray-500 mt-1">{teacher.universityName}</p>
          )}
        </div>
        <Link to="/teacher/books/upload" className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700">
          Upload Book
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-8">
        <StatCard icon={FiBook} label="My Books" value={stats?.totalBooks || 0} color="bg-blue-500" />
        <StatCard icon={FiEye} label="Total Reads" value={stats?.totalReads || 0} color="bg-green-500" />
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">Quick Start</h2>
        <div className="space-y-2 text-sm text-gray-600">
          <p>1. Upload your course books via <Link to="/teacher/books/upload" className="text-emerald-600 font-medium">Upload Book</Link></p>
          <p>2. Select the stream, semester, and course for each book</p>
          <p>3. Set visibility to "Private" for university-only access</p>
          <p>4. Track how students engage with your content via <Link to="/teacher/analytics" className="text-emerald-600 font-medium">Analytics</Link></p>
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboardPage;
