import { useState, useEffect } from 'react';
import { getMyAnalytics } from '../../api/analyticsApi';
import { FiClock, FiBookOpen, FiLayers, FiActivity } from 'react-icons/fi';

const StatCard = ({ icon: Icon, label, value, color, dark }) => (
  <div className={dark ? 'bg-white/5 border border-white/10 rounded-xl p-3' : 'glass-panel depth-card rounded-2xl p-4'}>
    <div className="flex items-center gap-3">
      <div className={`p-2.5 rounded-lg ${color}`}>
        <Icon className="text-lg text-white" />
      </div>
      <div>
        <p className={`text-xs ${dark ? 'text-white/45' : 'text-gray-500'}`}>{label}</p>
        <p className={`text-xl font-bold ${dark ? 'text-white' : 'text-gray-900'}`}>{value}</p>
      </div>
    </div>
  </div>
);

const ReadingStats = ({ dark = false }) => {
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

  const titleClass = dark ? 'section-title text-base mb-3' : 'text-xl font-bold text-gray-900 mb-4';
  const mutedClass = dark ? 'text-muted text-sm' : 'text-sm text-gray-500';
  const wrapperClass = dark ? '' : 'mt-8';

  if (loading || !stats) {
    return (
      <div className={dark ? '' : 'mt-8 glass-panel depth-card rounded-2xl p-4'}>
        <h2 className={titleClass}>Reading Stats</h2>
        <p className={mutedClass}>Loading reading stats...</p>
      </div>
    );
  }

  const hasData = stats.totalSessions > 0;

  return (
    <div className={wrapperClass}>
      <h2 className={titleClass}>Reading Stats</h2>
      {!hasData ? (
        <p className={mutedClass}>No reading sessions yet. Start reading to unlock analytics.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <StatCard
            icon={FiClock}
            label="Reading Time"
            value={stats.totalReadingHours >= 1 ? `${stats.totalReadingHours}h` : `${stats.totalReadingMinutes}m`}
            color="bg-indigo-500"
            dark={dark}
          />
          <StatCard
            icon={FiBookOpen}
            label="Books Completed"
            value={stats.booksCompleted}
            color="bg-green-500"
            dark={dark}
          />
          <StatCard
            icon={FiLayers}
            label="Pages Read"
            value={stats.totalPagesRead}
            color="bg-blue-500"
            dark={dark}
          />
          <StatCard
            icon={FiActivity}
            label="Sessions"
            value={stats.totalSessions}
            color="bg-purple-500"
            dark={dark}
          />
        </div>
      )}
    </div>
  );
};

export default ReadingStats;
