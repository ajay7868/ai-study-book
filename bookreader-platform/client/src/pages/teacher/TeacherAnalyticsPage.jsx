import { useState, useEffect } from 'react';
import { getTeacherReadsAnalytics } from '../../api/teacherApi';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';

const TeacherAnalyticsPage = () => {
  const [reads, setReads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await getTeacherReadsAnalytics();
        setReads(res.data.data.reads || []);
      } catch { toast.error('Failed to load analytics'); }
      finally { setLoading(false); }
    };
    fetch();
  }, []);

  if (loading) return <Loader />;

  const maxCount = Math.max(...reads.map((r) => r.count), 1);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Reading Analytics</h1>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Reads Over Last 30 Days</h2>

        {reads.length === 0 ? (
          <p className="text-gray-500 text-sm">No reading data yet. Data will appear once students start reading your books.</p>
        ) : (
          <div className="space-y-2">
            {reads.map((r) => (
              <div key={r.date} className="flex items-center gap-3">
                <span className="text-xs text-gray-500 w-20 shrink-0">{r.date}</span>
                <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full transition-all"
                    style={{ width: `${(r.count / maxCount) * 100}%` }} />
                </div>
                <span className="text-xs font-medium text-gray-700 w-10 text-right">{r.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TeacherAnalyticsPage;
