import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowRight, FiBookOpen, FiCheckCircle, FiFileText, FiPlayCircle, FiAward } from 'react-icons/fi';
import { getStudentDashboard } from '../api/dashboardApi';
import { getMyLoyalty } from '../api/loyaltyApi';
import ReadingStats from '../components/profile/ReadingStats';
import ReadingHeatmap from '../components/profile/ReadingHeatmap';
import TasteProfile from '../components/profile/TasteProfile';
import ReadingCalendar from '../components/profile/ReadingCalendar';

const TONE_CLASSES = {
  indigo: 'bg-indigo-50 text-indigo-600',
  green: 'bg-green-50 text-green-600',
  blue: 'bg-blue-50 text-blue-600',
  amber: 'bg-amber-50 text-amber-600',
};

const StatCard = ({ icon: Icon, label, value, tone = 'indigo' }) => (
  <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5">
    <div className={`w-10 h-10 rounded-xl ${TONE_CLASSES[tone] || TONE_CLASSES.indigo} flex items-center justify-center mb-3`}>
      <Icon className="text-lg" />
    </div>
    <p className="text-sm text-gray-500">{label}</p>
    <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
  </div>
);

const StudentDashboardPage = () => {
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [loyalty, setLoyalty] = useState({ points: 0 });

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const [dashboardRes, loyaltyRes] = await Promise.all([
          getStudentDashboard(),
          getMyLoyalty(),
        ]);
        setDashboard(dashboardRes.data.data);
        setLoyalty(loyaltyRes.data.data);
      } catch {
        toast.error('Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="text-center text-gray-500">Loading dashboard...</div>
      </div>
    );
  }

  const summary = dashboard?.summary || {
    booksInProgress: 0,
    completedBooks: 0,
    pagesRead: 0,
    savedArtifacts: 0,
  };
  const continueReading = dashboard?.continueReading || [];
  const nextAction = dashboard?.nextAction || { href: '/books', title: 'Pick your next book' };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-3xl p-6 sm:p-8 text-white mb-8">
          <p className="text-indigo-100 text-sm font-medium mb-2">Your reading command center</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mb-2">Dashboard</h1>
          <p className="text-white/85 text-sm sm:text-base mb-5">
            Keep momentum with one focused next step for today.
          </p>
          <Link
            to={nextAction.href}
            className="inline-flex items-center gap-2 px-5 py-3 bg-white text-indigo-700 rounded-xl font-semibold hover:bg-indigo-50 transition-colors"
          >
            {nextAction.title}
            <FiArrowRight />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard icon={FiBookOpen} label="Books in progress" value={summary.booksInProgress} />
          <StatCard icon={FiCheckCircle} label="Completed books" value={summary.completedBooks} tone="green" />
          <StatCard icon={FiPlayCircle} label="Pages read" value={summary.pagesRead} tone="blue" />
          <StatCard icon={FiFileText} label="Saved artifacts" value={summary.savedArtifacts} tone="amber" />
        </div>

        <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 mb-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <FiAward className="text-lg" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">Pathshala Points</h2>
                <p className="text-sm text-gray-500">Redeem options are coming soon.</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-3xl font-extrabold text-amber-600">{loyalty.points || 0}</p>
              <p className="text-xs text-gray-500">non-transferable</p>
            </div>
          </div>
        </section>

        <div className="mb-8">
          <ReadingStats />
          <ReadingHeatmap />
          <TasteProfile />
          <ReadingCalendar />
        </div>

        <section className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">Continue reading</h2>
            <Link to="/books" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
              Browse books
            </Link>
          </div>

          {continueReading.length === 0 ? (
            <div className="text-sm text-gray-500 bg-gray-50 rounded-xl p-4">
              No active books yet. Start your first study session now.
            </div>
          ) : (
            <div className="space-y-3">
              {continueReading.map((item) => (
                <Link
                  key={item.id}
                  to={item.readHref}
                  className="block border border-gray-200 rounded-xl p-4 hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-gray-900">{item.title}</h3>
                      <p className="text-sm text-gray-500">{item.author}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Last page {item.lastPageRead} of {item.totalPages}
                      </p>
                    </div>
                    <div className="text-right min-w-[92px]">
                      <p className="text-lg font-bold text-indigo-700">{item.progress}%</p>
                      <p className="text-xs text-gray-500">progress</p>
                    </div>
                  </div>
                  <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600" style={{ width: `${item.progress}%` }} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default StudentDashboardPage;
