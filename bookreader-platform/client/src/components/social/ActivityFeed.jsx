import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getFeed } from '../../api/socialApi';
import { FiBookOpen, FiStar, FiUsers } from 'react-icons/fi';

const ActivityFeed = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getFeed(20)
      .then((res) => setActivities(res.data.data.activities || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-center text-gray-500 py-8 text-sm">Loading feed...</div>;
  }

  if (activities.length === 0) {
    return (
      <div className="text-center py-12">
        <FiUsers className="text-4xl text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500 text-sm">No activity yet. Follow readers to see their updates here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activities.map((activity, idx) => (
        <div key={idx} className="bg-white border border-gray-200 rounded-xl p-4 flex items-start gap-3">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
            activity.type === 'completed' ? 'bg-green-100' : 'bg-amber-100'
          }`}>
            {activity.type === 'completed' ? (
              <FiBookOpen className="text-green-600 text-sm" />
            ) : (
              <FiStar className="text-amber-600 text-sm" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm text-gray-900">
              <span className="font-semibold">{activity.user?.name || 'A reader'}</span>{' '}
              {activity.text}
            </p>
            {activity.book && (
              <Link
                to={`/books/${activity.book.slug || activity.book._id}`}
                className="text-xs text-indigo-600 hover:text-indigo-700 mt-0.5 inline-block"
              >
                View book
              </Link>
            )}
            <p className="text-[10px] text-gray-400 mt-1">
              {new Date(activity.date).toLocaleDateString()}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default ActivityFeed;
