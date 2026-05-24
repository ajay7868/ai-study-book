import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { joinUniversity } from '../api/studentUniversityApi';
import SEO from '../components/common/SEO';
import toast from 'react-hot-toast';
import { FiKey } from 'react-icons/fi';

const UniversityJoinPage = () => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!code.trim()) { toast.error('Please enter an invite code'); return; }
    setLoading(true);
    try {
      await joinUniversity(code.trim());
      toast.success('Successfully joined university!');
      navigate('/my-universities');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid invite code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8 sm:py-12">
      <SEO
        title="Join University"
        description="Join your university on StudyWithPathShala with an invite code to access private ebooks, textbooks, course books, notes, and study materials."
        url="/join-university"
        robots="noindex, follow"
      />
      <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 text-center">
        <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <FiKey className="text-2xl text-indigo-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Join University</h1>
        <p className="text-sm text-gray-500 mb-6">Enter the invite code shared by your university to access private course materials</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="text" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Enter invite code (e.g. IITD2026)"
            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-center text-lg font-mono tracking-widest uppercase focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            maxLength={20} required />
          <button type="submit" disabled={loading}
            className="w-full py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            {loading ? 'Joining...' : 'Join University'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default UniversityJoinPage;
