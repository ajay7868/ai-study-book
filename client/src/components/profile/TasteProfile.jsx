import { useState, useEffect } from 'react';
import { getTasteProfile } from '../../api/analyticsApi';
import { FiPieChart } from 'react-icons/fi';

const COLORS = [
  'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500',
  'bg-cyan-500', 'bg-purple-500', 'bg-orange-500', 'bg-teal-500',
];

const TasteProfile = ({ dark = false }) => {
  const [profile, setProfile] = useState([]);
  const [totalBooks, setTotalBooks] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTasteProfile()
      .then((res) => {
        setProfile(res.data.data.profile || []);
        setTotalBooks(res.data.data.totalBooks || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const titleClass = dark ? 'section-title text-sm' : 'font-semibold text-gray-900 text-sm';
  const mutedClass = dark ? 'text-muted text-sm' : 'text-sm text-gray-500';
  const iconClass = dark ? 'text-indigo-400' : 'text-indigo-600';
  const wrapClass = dark ? '' : 'glass-panel depth-card rounded-2xl p-4 mt-6';
  const metaClass = dark ? 'text-white/40 text-xs ml-auto' : 'text-gray-400 text-xs ml-auto';
  const catClass = dark ? 'text-xs text-white/80 font-medium' : 'text-xs text-gray-700 font-medium';
  const pctClass = dark ? 'text-xs text-white/40' : 'text-xs text-gray-400';
  const trackClass = dark ? 'bg-white/10' : 'bg-gray-100';

  if (loading) {
    return (
      <div className={wrapClass}>
        <div className="flex items-center gap-2 mb-1">
          <FiPieChart className={iconClass} />
          <h3 className={titleClass}>Reading Taste Profile</h3>
        </div>
        <p className={mutedClass}>Loading taste profile...</p>
      </div>
    );
  }

  if (profile.length === 0) {
    return (
      <div className={wrapClass}>
        <div className="flex items-center gap-2 mb-1">
          <FiPieChart className={iconClass} />
          <h3 className={titleClass}>Reading Taste Profile</h3>
        </div>
        <p className={mutedClass}>No profile yet. Read books from different categories to build your taste map.</p>
      </div>
    );
  }

  return (
    <div className={wrapClass}>
      <div className="flex items-center gap-2 mb-4">
        <FiPieChart className={iconClass} />
        <h3 className={titleClass}>Reading Taste Profile</h3>
        <span className={metaClass}>{totalBooks} books</span>
      </div>

      <div className="space-y-2.5">
        {profile.slice(0, 8).map((item, idx) => (
          <div key={item.category}>
            <div className="flex items-center justify-between mb-0.5">
              <span className={catClass}>{item.category}</span>
              <span className={pctClass}>
                {item.bookCount} book{item.bookCount !== 1 ? 's' : ''} ({item.percentage}%)
              </span>
            </div>
            <div className={`w-full h-2 ${trackClass} rounded-full overflow-hidden`}>
              <div
                className={`h-full rounded-full transition-all duration-500 ${COLORS[idx % COLORS.length]}`}
                style={{ width: `${item.percentage}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TasteProfile;
