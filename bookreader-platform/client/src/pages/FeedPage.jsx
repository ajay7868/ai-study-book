import ActivityFeed from '../components/social/ActivityFeed';
import { FiRss } from 'react-icons/fi';

const FeedPage = () => {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <FiRss className="text-2xl text-indigo-600" />
        <h1 className="text-2xl font-bold text-gray-900">Activity Feed</h1>
      </div>
      <ActivityFeed />
    </div>
  );
};

export default FeedPage;
