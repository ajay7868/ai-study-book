import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowRight,
  FiBookOpen,
  FiEdit3,
  FiRefreshCw,
  FiTarget,
  FiTrendingUp,
  FiZap,
} from 'react-icons/fi';
import { getStudentDashboard } from '../api/dashboardApi';
import BookGrid from '../components/books/BookGrid';
import Loader from '../components/common/Loader';
import SEO from '../components/common/SEO';

const StatCard = ({ icon: Icon, label, value, helper }) => (
  <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
      <Icon className="text-xl" aria-hidden="true" />
    </div>
    <p className="text-2xl font-extrabold text-gray-900">{value}</p>
    <p className="mt-1 text-sm font-medium text-gray-600">{label}</p>
    {helper && <p className="mt-1 text-xs text-gray-400">{helper}</p>}
  </div>
);

const EmptyStudyState = () => (
  <div className="rounded-3xl border border-dashed border-indigo-200 bg-indigo-50/60 p-8 text-center">
    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-sm">
      <FiBookOpen className="text-2xl" aria-hidden="true" />
    </div>
    <h2 className="text-xl font-bold text-gray-900">Start your first exam study session</h2>
    <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600">
      Pick a textbook, open the smart reader, and use summaries, quizzes, flashcards,
      notes, and highlights to turn reading into revision.
    </p>
    <Link
      to="/books"
      className="mt-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700"
    >
      Browse exam books
      <FiArrowRight aria-hidden="true" />
    </Link>
  </div>
);

const StudentDashboardPage = () => {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getStudentDashboard();
      setDashboard(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load your dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) return <Loader />;

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-2xl border border-red-100 bg-red-50 p-6 text-center">
          <h1 className="text-xl font-bold text-red-700">Dashboard unavailable</h1>
          <p className="mt-2 text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={fetchDashboard}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
          >
            <FiRefreshCw aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const summary = dashboard?.summary || {};
  const continueReading = dashboard?.continueReading || [];
  const nextAction = dashboard?.nextAction || { href: '/books', label: 'Find your first exam book' };
  const displayName = dashboard?.student?.name || 'Student';

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-white">
      <SEO
        title="My Study Dashboard"
        description="Continue reading, track study progress, and jump back into AI-powered exam preparation."
        url="/dashboard"
      />

      <section className="mx-auto max-w-7xl px-4 py-8 sm:py-12">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-purple-700 p-6 text-white shadow-xl sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-white/70">Today&apos;s Study Plan</p>
              <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">
                Welcome back, {displayName}. Ready to score better?
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/80 sm:text-base">
                Continue your latest textbook, revise saved notes, and keep your reading streak alive.
              </p>
            </div>
            <Link
              to={nextAction.href}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-bold text-indigo-700 shadow-lg transition-colors hover:bg-indigo-50"
            >
              {nextAction.label}
              <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={FiBookOpen}
            label="Books in progress"
            value={summary.booksInProgress || 0}
            helper="Open textbooks you can continue"
          />
          <StatCard
            icon={FiTrendingUp}
            label="Pages read"
            value={summary.pagesRead || 0}
            helper="Across active books"
          />
          <StatCard
            icon={FiEdit3}
            label="Saved study items"
            value={summary.savedArtifacts || 0}
            helper="Notes, bookmarks, and highlights"
          />
          <StatCard
            icon={FiZap}
            label="Current streak"
            value={`${summary.currentStreak || 0} days`}
            helper={`Best: ${summary.longestStreak || 0} days`}
          />
        </div>

        <section className="mt-10">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Continue Reading</p>
              <h2 className="text-2xl font-extrabold text-gray-900">Pick up your exam prep</h2>
            </div>
            <Link
              to="/books"
              className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Browse more books
              <FiArrowRight aria-hidden="true" />
            </Link>
          </div>

          {continueReading.length > 0 ? (
            <BookGrid books={continueReading} />
          ) : (
            <EmptyStudyState />
          )}
        </section>

        <section className="mt-10 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <FiTarget className="text-xl" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Suggested exam loop</h2>
              <p className="mt-1 text-sm leading-6 text-gray-600">
                Read a few pages, generate a summary, take a quiz, save one note, and bookmark
                the hardest concept for revision.
              </p>
            </div>
          </div>
        </section>
      </section>
    </div>
  );
};

export default StudentDashboardPage;
