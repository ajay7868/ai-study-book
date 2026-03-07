import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { getPublicProfile } from '../api/socialApi';
import FollowButton from '../components/social/FollowButton';
import Loader from '../components/common/Loader';
import { FiUser, FiUsers, FiBookOpen, FiZap } from 'react-icons/fi';

const PublicProfilePage = () => {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPublicProfile(userId)
      .then((res) => setProfile(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId]);

  if (loading) return <Loader />;
  if (!profile) return <div className="text-center py-12 text-gray-500">Profile not found</div>;

  const { user, followerCount, followingCount, booksCompleted, isFollowing } = profile;

  return (
    <div className="max-w-md mx-auto px-4 py-8">
      {/* Profile header */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 text-center">
        <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <FiUser className="text-2xl text-indigo-600" />
        </div>
        <h1 className="text-xl font-bold text-gray-900">{user.name || 'Reader'}</h1>
        <p className="text-sm text-gray-500 mt-1">
          Member since {new Date(user.memberSince).toLocaleDateString()}
        </p>

        {/* Follow button */}
        <div className="mt-4">
          <FollowButton userId={userId} initialFollowing={isFollowing} />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-gray-100">
          <div>
            <div className="flex items-center justify-center gap-1 text-gray-400 mb-1">
              <FiUsers className="text-xs" />
            </div>
            <p className="text-lg font-bold text-gray-900">{followerCount}</p>
            <p className="text-xs text-gray-500">Followers</p>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-gray-400 mb-1">
              <FiUsers className="text-xs" />
            </div>
            <p className="text-lg font-bold text-gray-900">{followingCount}</p>
            <p className="text-xs text-gray-500">Following</p>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-gray-400 mb-1">
              <FiBookOpen className="text-xs" />
            </div>
            <p className="text-lg font-bold text-gray-900">{booksCompleted}</p>
            <p className="text-xs text-gray-500">Books Read</p>
          </div>
        </div>

        {/* Reading streak */}
        {user.readingStreak?.current > 0 && (
          <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-center gap-2 justify-center">
            <FiZap className="text-amber-600" />
            <span className="text-sm text-amber-700 font-medium">
              {user.readingStreak.current} day streak
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicProfilePage;
