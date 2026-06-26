import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowRight, FiBookOpen, FiCheckCircle, FiFileText, FiPlayCircle, FiAward, FiZap } from 'react-icons/fi';
import { getStudentDashboard } from '../api/dashboardApi';
import { getMyLoyalty } from '../api/loyaltyApi';
import ReadingStats from '../components/profile/ReadingStats';
import ReadingHeatmap from '../components/profile/ReadingHeatmap';
import TasteProfile from '../components/profile/TasteProfile';
import ReadingCalendar from '../components/profile/ReadingCalendar';
import GlassHero from '../components/ui/GlassHero';
import DepthStatCard from '../components/ui/DepthStatCard';
import SceneBackground from '../components/ui/SceneBackground';
import Loader from '../components/common/Loader';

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
  const nextAction = dashboard?.nextAction || { href: '/books', title: 'Pick your next book' };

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
                    className="group flex items-center gap-4 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-indigo-400/30 transition-all"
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
                    <FiArrowRight className="text-white/30 group-hover:text-indigo-300 shrink-0 transition-colors" />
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
