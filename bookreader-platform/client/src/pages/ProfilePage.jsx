import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ReadingStats from '../components/profile/ReadingStats';
import TasteProfile from '../components/profile/TasteProfile';
import ReadingHeatmap from '../components/profile/ReadingHeatmap';
import ReadingCalendar from '../components/profile/ReadingCalendar';
import toast from 'react-hot-toast';
import { FiTarget } from 'react-icons/fi';

const ProfilePage = () => {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfile({ name, email });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">My Profile</h1>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-500 mb-1">Phone</label>
          <p className="text-gray-900">{user?.phone}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-400 mt-1">Used for purchase receipts</p>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      <ReadingStats />

      {/* Reading Challenges link */}
      <Link
        to="/challenges"
        className="mt-6 flex items-center gap-3 bg-white border border-gray-200 rounded-xl p-4 hover:border-indigo-300 transition-colors"
      >
        <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
          <FiTarget className="text-indigo-600" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Reading Challenges</h3>
          <p className="text-xs text-gray-500">Set goals and track your reading progress</p>
        </div>
      </Link>

      <TasteProfile />

      <ReadingHeatmap />

      <ReadingCalendar />
    </div>
  );
};

export default ProfilePage;
