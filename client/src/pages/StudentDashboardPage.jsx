import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowRight, FiBookOpen, FiCheckCircle, FiFileText, FiPlayCircle, FiAward, FiZap } from 'react-icons/fi';
import { getStudentDashboard } from '../api/dashboardApi';
import { getRevisionPlan } from '../api/revisionApi';
import { updatePreferences } from '../api/preferencesApi';
import { getMyLoyalty } from '../api/loyaltyApi';
import ReadingStats from '../components/profile/ReadingStats';
import ReadingHeatmap from '../components/profile/ReadingHeatmap';
import TasteProfile from '../components/profile/TasteProfile';
import ReadingCalendar from '../components/profile/ReadingCalendar';
import GlassHero from '../components/ui/GlassHero';
import DepthStatCard from '../components/ui/DepthStatCard';
import SceneBackground from '../components/ui/SceneBackground';
import Loader from '../components/common/Loader';

const PLAN_GROUPS = [
  { state: 'needs_attention', label: 'Needs attention' },
  { state: 'needs_revision', label: 'Needs revision' },
  { state: 'developing', label: 'Developing' },
  { state: 'strong', label: 'Strong' },
];

const StudyPlan = ({ topics, failed }) => {
  const items = topics?.topics || [];
  const groups = PLAN_GROUPS
    .map((group) => ({ ...group, items: items.filter((topic) => topic.state === group.state) }))
    .filter((group) => group.items.length > 0);

  return (
    <section className="bento-card neon-border rounded-2xl p-5 sm:p-6 mb-6" aria-labelledby="study-plan-heading">
      <h2 id="study-plan-heading" className="section-title text-lg">Your study plan</h2>
      {failed ? (
        <p className="text-sm text-white mt-3">Could not load your study plan.</p>
      ) : null}
      {!failed && items.length === 0 ? (
        <p className="text-sm text-white mt-3">Nothing needs attention yet. Read a page and try a question.</p>
      ) : null}
      {groups.map((group) => (
        <div key={group.state} className="mt-4">
          <h3 className="text-sm font-semibold text-indigo-200">{group.label}</h3>
          <ul className="mt-2 space-y-2">
            {group.items.map((topic) => {
              const locked = !String(topic.readHref || '').startsWith('/read/');
              const action = locked ? `Unlock ${topic.title}` : `Revise page ${topic.pageNumber}`;
              return (
                <li key={`${topic.bookId}-${topic.pageNumber}`}>
                  <Link
                    to={topic.readHref}
                    className="block rounded-xl bg-white/5 border border-white/10 px-3 py-3 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
                  >
                    <span className="block text-sm font-semibold text-white">
                      {topic.title} · page {topic.pageNumber}
                    </span>
                    <span className="block text-sm text-slate-200 mt-1">
                      {group.label} · Mastery {topic.mastery}. {topic.reason}
                    </span>
                    <span className="block text-sm font-semibold text-indigo-300 mt-1">{action}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
};

const examSentence = (plan) => {
  if (!plan?.examDate || plan.daysUntilExam == null) return '';
  const days = plan.daysUntilExam;
  const dayLabel = Math.abs(days) === 1 ? 'day' : 'days';
  const pages = plan.dailyPageTarget ? `, ${plan.dailyPageTarget} pages today` : '';
  if (days < 0) return `Exam was ${Math.abs(days)} ${dayLabel} ago${pages}.`;
  return `Exam in ${days} ${dayLabel}${pages}.`;
};

const StudentDashboardPage = () => {
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [loyalty, setLoyalty] = useState({ points: 0 });
  const [editingPlan, setEditingPlan] = useState(false);
  const [examDate, setExamDate] = useState('');
  const [pageTarget, setPageTarget] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [studyTopics, setStudyTopics] = useState(null);
  const [planFailed, setPlanFailed] = useState(false);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const [dashboardRes, loyaltyRes] = await Promise.all([
          getStudentDashboard(),
          getMyLoyalty(),
        ]);
        setDashboard(dashboardRes.data.data);
        setLoyalty(loyaltyRes.data.data);
        const plan = dashboardRes.data.data?.studyPlan;
        if (plan?.examDate) setExamDate(String(plan.examDate).slice(0, 10));
        if (plan?.dailyPageTarget) setPageTarget(String(plan.dailyPageTarget));
        try {
          const planRes = await getRevisionPlan();
          setStudyTopics(planRes.data.data);
        } catch {
          setPlanFailed(true);
        }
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
      <div className="min-h-screen scene-dark">
        <SceneBackground />
        <Loader className="min-h-screen" />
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
  const revisionQueue = dashboard?.revisionQueue || [];
  const savedPage = dashboard?.savedPage || null;
  const studyPlan = dashboard?.studyPlan || {};
  const nextAction = dashboard?.nextAction || { href: '/books', title: 'Pick your next book' };
  const showPlanForm = !studyPlan.examDate || editingPlan;

  const saveExamPlan = async (event) => {
    event.preventDefault();
    const target = Number(pageTarget);
    if (!examDate || !Number.isInteger(target) || target < 1 || target > 100) {
      toast.error('Set an exam date and a daily target from 1 to 100');
      return;
    }
    setSavingPlan(true);
    try {
      await updatePreferences({ examDate, dailyPageTarget: target });
      const dashboardRes = await getStudentDashboard();
      setDashboard(dashboardRes.data.data);
      setEditingPlan(false);
    } catch {
      toast.error('Could not save exam plan');
    } finally {
      setSavingPlan(false);
    }
  };

  return (
    <div className="min-h-screen scene-dark immersive-shell relative">
      <SceneBackground />

      <div className="relative max-w-6xl mx-auto px-4 py-8 sm:py-10">
        <GlassHero
          eyebrow="Learning command center"
          title="Your Dashboard"
          description="One place for today's reading goal, reading streak, saved notes, and your overall learning progress."
          actionHref={nextAction.href}
          actionLabel={nextAction.title}
        />

        <StudyPlan topics={studyTopics} failed={planFailed} />

        <section className="bento-card neon-border rounded-2xl p-5 sm:p-6 mb-6" aria-labelledby="revision-queue-heading">
          <h2 id="revision-queue-heading" className="section-title text-lg">Revise these pages</h2>
          {studyPlan.examDate ? (
            <p className="text-sm text-white mt-2">{examSentence(studyPlan)}</p>
          ) : null}
          {showPlanForm ? (
            <form onSubmit={saveExamPlan} className="mt-3 flex flex-wrap items-end gap-3">
              <label className="text-sm text-white">
                Exam date
                <input
                  type="date"
                  value={examDate}
                  onChange={(event) => setExamDate(event.target.value)}
                  required
                  className="mt-1 block rounded-lg bg-white text-gray-900 border border-gray-300 px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
                />
              </label>
              <label className="text-sm text-white">
                Pages per day
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={pageTarget}
                  onChange={(event) => setPageTarget(event.target.value)}
                  required
                  className="mt-1 block w-28 rounded-lg bg-white text-gray-900 border border-gray-300 px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
                />
              </label>
              <button
                type="submit"
                disabled={savingPlan}
                className="min-h-[44px] px-3 rounded-lg bg-indigo-600 text-white text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
              >
                {savingPlan ? 'Saving…' : 'Save exam plan'}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingPlan(true)}
              className="mt-2 text-sm font-semibold text-indigo-300 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
            >
              Change exam plan
            </button>
          )}

          {revisionQueue.length === 0 ? (
            <p className="text-muted text-sm mt-4">Nothing to revise right now.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {revisionQueue.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.readHref}
                    className="block rounded-xl bg-white/5 border border-white/10 px-3 py-3 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
                  >
                    <span className="block text-sm font-semibold text-white">
                      {item.title} · page {item.pageNumber}
                    </span>
                    <span className="block text-sm text-slate-200 mt-1">{item.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {savedPage ? (
            <p className="mt-4 text-sm text-white">
              Saved page:{' '}
              <Link
                to={savedPage.readHref}
                className="font-semibold text-indigo-300 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
              >
                {savedPage.title}, page {savedPage.pageNumber}
              </Link>
            </p>
          ) : null}
        </section>

        {/* Bento stats grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 perspective-scene">
          <DepthStatCard icon={FiBookOpen} label="In progress" value={summary.booksInProgress} />
          <DepthStatCard icon={FiCheckCircle} label="Completed" value={summary.completedBooks} tone="green" />
          <DepthStatCard icon={FiPlayCircle} label="Pages read" value={summary.pagesRead} tone="blue" />
          <DepthStatCard icon={FiFileText} label="Saved notes" value={summary.savedArtifacts} tone="amber" />
        </div>

        {/* Bento row: points + continue reading */}
        <div className="grid lg:grid-cols-5 gap-4 mb-6">
          <section className="lg:col-span-2 bento-card neon-border rounded-2xl p-5 sm:p-6 relative overflow-hidden">
            <div className="absolute -right-6 -top-6 w-28 h-28 bg-amber-500/20 rounded-full blur-2xl pointer-events-none" />
            <div className="relative flex flex-col h-full justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/40 shrink-0">
                  <FiAward className="text-xl" />
                </div>
                <div>
                  <h2 className="section-title text-lg">Pathshala Points</h2>
                  <p className="text-muted text-sm">Redeem rewards — coming soon</p>
                </div>
              </div>
              <div>
                <p className="text-5xl font-extrabold bg-gradient-to-r from-amber-300 to-orange-400 bg-clip-text text-transparent">
                  {loyalty.points || 0}
                </p>
                <p className="text-muted text-xs mt-1">non-transferable</p>
              </div>
            </div>
          </section>

          <section className="lg:col-span-3 bento-card neon-border rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                  <FiZap className="text-white" />
                </div>
                <h2 className="section-title text-lg">Continue reading</h2>
              </div>
              <Link to="/books" className="text-sm font-semibold text-indigo-300 hover:text-indigo-200 inline-flex items-center gap-1 group">
                Browse
                <FiArrowRight className="text-xs group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            {continueReading.length === 0 ? (
              <p className="text-muted text-sm text-center py-6">No active books — start your first study session.</p>
            ) : (
              <div className="space-y-2">
                {continueReading.slice(0, 3).map((item) => (
                  <Link
                    key={item.id}
                    to={item.readHref}
                    className="group flex items-center gap-4 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-indigo-400/30 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
                  >
                    <div className="w-10 h-14 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 shrink-0 shadow-lg flex items-center justify-center text-white text-xs font-bold">
                      {item.progress}%
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-white truncate group-hover:text-indigo-200 transition-colors text-sm">
                        {item.title}
                      </h3>
                      <p className="text-muted text-xs">{item.author}</p>
                      <div className="mt-2 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-400 to-violet-400 rounded-full progress-glow"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-indigo-200 shrink-0">Continue</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Analytics bento grid */}
        <div className="grid md:grid-cols-2 gap-4 mb-6">
          <div className="bento-section neon-border">
            <ReadingStats dark />
          </div>
          <div className="bento-section neon-border">
            <ReadingHeatmap dark />
          </div>
          <div className="bento-section neon-border">
            <TasteProfile dark />
          </div>
          <div className="bento-section neon-border">
            <ReadingCalendar dark />
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboardPage;
