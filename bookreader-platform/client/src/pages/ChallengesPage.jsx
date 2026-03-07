import { useState, useEffect } from 'react';
import { getChallenges, createChallenge, deleteChallenge } from '../api/challengeApi';
import ChallengeCard from '../components/profile/ChallengeCard';
import toast from 'react-hot-toast';
import { FiPlus, FiTarget } from 'react-icons/fi';

const CHALLENGE_TYPES = [
  { value: 'books_count', label: 'Books to read', placeholder: 'e.g., 12' },
  { value: 'pages_count', label: 'Pages to read', placeholder: 'e.g., 1000' },
  { value: 'hours_count', label: 'Hours of reading', placeholder: 'e.g., 50' },
  { value: 'streak_days', label: 'Day streak', placeholder: 'e.g., 30' },
];

const ChallengesPage = () => {
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [tab, setTab] = useState('active');
  const [form, setForm] = useState({
    title: '',
    type: 'books_count',
    target: '',
    endDate: '',
  });

  const fetchChallenges = async () => {
    try {
      const res = await getChallenges(tab);
      setChallenges(res.data.data.challenges);
    } catch {
      toast.error('Failed to load challenges');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchChallenges();
  }, [tab]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title || !form.target || !form.endDate) {
      toast.error('All fields are required');
      return;
    }

    try {
      await createChallenge({
        title: form.title,
        type: form.type,
        target: parseInt(form.target),
        startDate: new Date().toISOString(),
        endDate: new Date(form.endDate).toISOString(),
      });
      toast.success('Challenge created!');
      setShowForm(false);
      setForm({ title: '', type: 'books_count', target: '', endDate: '' });
      fetchChallenges();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create challenge');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteChallenge(id);
      setChallenges((prev) => prev.filter((c) => c._id !== id));
      toast.success('Challenge deleted');
    } catch {
      toast.error('Failed to delete challenge');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiTarget className="text-2xl text-indigo-600" />
          <h1 className="text-2xl font-bold text-gray-900">Reading Challenges</h1>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
        >
          <FiPlus /> New Challenge
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-gray-200 rounded-xl p-4 mb-6 space-y-3">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Challenge name (e.g., Read 12 books in 2025)"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            maxLength={200}
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              {CHALLENGE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <input
              type="number"
              value={form.target}
              onChange={(e) => setForm({ ...form, target: e.target.value })}
              placeholder={CHALLENGE_TYPES.find((t) => t.value === form.type)?.placeholder}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
              min={1}
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">End date</label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              min={new Date().toISOString().split('T')[0]}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700"
            >
              Create Challenge
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex gap-1 mb-4 border-b border-gray-200">
        {['active', 'completed', 'all'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize ${
              tab === t
                ? 'text-indigo-600 border-b-2 border-indigo-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'all' ? 'All' : t}
          </button>
        ))}
      </div>

      {/* Challenge list */}
      {loading ? (
        <div className="text-center text-gray-500 py-8">Loading...</div>
      ) : challenges.length === 0 ? (
        <div className="text-center py-12">
          <FiTarget className="text-4xl text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">
            {tab === 'active' ? 'No active challenges. Create one to get started!' : 'No challenges found.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {challenges.map((c) => (
            <ChallengeCard key={c._id} challenge={c} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
};

export default ChallengesPage;
