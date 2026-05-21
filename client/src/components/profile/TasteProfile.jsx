import { useState, useEffect } from 'react';
import { getTasteProfile } from '../../api/analyticsApi';
import { FiPieChart } from 'react-icons/fi';

const COLORS = [
  'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500',
  'bg-cyan-500', 'bg-purple-500', 'bg-orange-500', 'bg-teal-500',
];

const TasteProfile = () => {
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

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
        <div className="flex items-center gap-2 mb-1">
          <FiPieChart className="text-indigo-600" />
          <h3 className="font-semibold text-gray-900 text-sm">Reading Taste Profile</h3>
        </div>
        <p className="text-sm text-gray-500">Loading taste profile...</p>
      </div>
    );
  }

  if (profile.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
        <div className="flex items-center gap-2 mb-1">
          <FiPieChart className="text-indigo-600" />
          <h3 className="font-semibold text-gray-900 text-sm">Reading Taste Profile</h3>
        </div>
        <p className="text-sm text-gray-500">No profile yet. Read books from different categories to build your taste map.</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
      <div className="flex items-center gap-2 mb-4">
        <FiPieChart className="text-indigo-600" />
        <h3 className="font-semibold text-gray-900 text-sm">Reading Taste Profile</h3>
        <span className="text-gray-400 text-xs ml-auto">{totalBooks} books</span>
      </div>

      {/* Bar chart */}
      <div className="space-y-2.5">
        {profile.slice(0, 8).map((item, idx) => (
          <div key={item.category}>
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-xs text-gray-700 font-medium">{item.category}</span>
              <span className="text-xs text-gray-400">
                {item.bookCount} book{item.bookCount !== 1 ? 's' : ''} ({item.percentage}%)
              </span>
            </div>
            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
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
