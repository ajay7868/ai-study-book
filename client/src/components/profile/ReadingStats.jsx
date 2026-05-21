import { useState, useEffect } from 'react';
import { getMyAnalytics } from '../../api/analyticsApi';
import { FiClock, FiBookOpen, FiLayers, FiActivity } from 'react-icons/fi';

const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-4">
    <div className="flex items-center gap-3">
      <div className={`p-2.5 rounded-lg ${color}`}>
        <Icon className="text-lg text-white" />
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  </div>
);

const ReadingStats = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await getMyAnalytics();
        setStats(res.data.data.stats);
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading || !stats) {
    return (
      <div className="mt-8 bg-white border border-gray-200 rounded-xl p-4">
        <h2 className="text-xl font-bold text-gray-900 mb-2">Reading Stats</h2>
        <p className="text-sm text-gray-500">Loading reading stats...</p>
      </div>
    );
  }

  const hasData = stats.totalSessions > 0;

  return (
    <div className="mt-8">
      <h2 className="text-xl font-bold text-gray-900 mb-4">Reading Stats</h2>
      {!hasData ? (
        <div className="bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-500">
          No reading sessions yet. Start reading to unlock analytics.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            icon={FiClock}
            label="Reading Time"
            value={stats.totalReadingHours >= 1 ? `${stats.totalReadingHours}h` : `${stats.totalReadingMinutes}m`}
            color="bg-indigo-500"
          />
          <StatCard
            icon={FiBookOpen}
            label="Books Completed"
            value={stats.booksCompleted}
            color="bg-green-500"
          />
          <StatCard
            icon={FiLayers}
            label="Pages Read"
            value={stats.totalPagesRead}
            color="bg-blue-500"
          />
          <StatCard
            icon={FiActivity}
            label="Sessions"
            value={stats.totalSessions}
            color="bg-purple-500"
          />
        </div>
      )}
    </div>
  );
};

export default ReadingStats;
