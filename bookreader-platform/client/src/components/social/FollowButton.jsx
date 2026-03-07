import { useState } from 'react';
import { followUser, unfollowUser } from '../../api/socialApi';
import toast from 'react-hot-toast';
import { FiUserPlus, FiUserCheck } from 'react-icons/fi';

const FollowButton = ({ userId, initialFollowing = false, onToggle }) => {
  const [isFollowing, setIsFollowing] = useState(initialFollowing);
  const [loading, setLoading] = useState(false);

  const handleToggle = async () => {
    setLoading(true);
    try {
      if (isFollowing) {
        await unfollowUser(userId);
        setIsFollowing(false);
        toast.success('Unfollowed');
      } else {
        await followUser(userId);
        setIsFollowing(true);
        toast.success('Following!');
      }
      onToggle?.(!isFollowing);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 ${
        isFollowing
          ? 'bg-gray-100 text-gray-700 hover:bg-red-50 hover:text-red-600'
          : 'bg-indigo-600 text-white hover:bg-indigo-700'
      }`}
    >
      {isFollowing ? <><FiUserCheck /> Following</> : <><FiUserPlus /> Follow</>}
    </button>
  );
};

export default FollowButton;
