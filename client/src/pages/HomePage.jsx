import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getBooks, getPublicStats } from '../api/bookApi';
import { getCategories } from '../api/categoryApi';
import { getContinueReading } from '../api/progressApi';
import { useAuth } from '../context/AuthContext';
import BookGrid from '../components/books/BookGrid';
import Loader from '../components/common/Loader';
import Logo from '../components/common/Logo';
import SEO from '../components/common/SEO';
import SeoFaqSection from '../components/common/SeoFaqSection';
import RecommendationCarousel from '../components/books/RecommendationCarousel';
import BookStack3D from '../components/ui/BookStack3D';
import SmartStudyingSection from '../components/home/SmartStudyingSection';
import StudyOSSection from '../components/home/StudyOSSection';
import { DEFAULT_SEO_KEYWORDS, getCategoryPath, SITE_URL } from '../utils/seo';
import { getPublicSeoForPath, buildHomePageJsonLd } from '../utils/seoPublicMetadata';
import {
  FiArrowRight, FiBookOpen, FiCpu, FiUsers, FiTrendingUp, FiStar, FiUnlock,
  FiChevronRight,
} from 'react-icons/fi';

const STAT_ICONS = {
  books: FiBookOpen,
  readers: FiUsers,
  tools: FiCpu,
  pages: FiTrendingUp,
};

const HomePage = () => {
  const [featuredBooks, setFeaturedBooks] = useState([]);
  const [freeBooks, setFreeBooks] = useState([]);
  const [continueReading, setContinueReading] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState([
    { label: 'Books Available', value: '500+', icon: FiBookOpen },
    { label: 'Active Readers', value: '10K+', icon: FiUsers },
    { label: 'AI Study Tools', value: '8', icon: FiCpu },
    { label: 'Pages Read Daily', value: '50K+', icon: FiTrendingUp },
  ]);
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const promises = [
          getBooks({ limit: 6 }),
          getBooks({ limit: 6, isFree: true }),
          getCategories(),
        ];
        if (isAuthenticated) {
          promises.push(getContinueReading(4));
        }
        const results = await Promise.all(promises);
        setFeaturedBooks(results[0].data.data.books);
        setFreeBooks(results[1].data.data.books);
        setCategories(results[2].data.data.categories);
        if (results[3]) {
          setContinueReading(results[3].data.data.books);
        }

        // Fetch dynamic stats
        try {
          const statsRes = await getPublicStats();
          if (statsRes?.data?.data?.stats) {
            const apiStats = statsRes.data.data.stats.map((s) => ({
              label: s.label,
              value: s.value,
              icon: STAT_ICONS[s.key] || FiBookOpen,
            }));
            setStats(apiStats);
          }
        } catch {
          // Fall back silently
        }
      } catch {
        // Silently handle
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [isAuthenticated]);

  if (loading) return <Loader />;

  return (
    <div className="min-h-screen bg-white">
      <SEO
        title="StudyWithPathShala"
        description="StudyWithPathShala is an AI-powered ebook platform and online book library for students. Read ebooks, textbooks, free books, notes, and study materials with highlights, quizzes, flashcards, and an AI study assistant."
        keywords={`${DEFAULT_SEO_KEYWORDS}, best ebook platform for students, online book platform India, AI ebook reader, college books online`}
        url="/"
        jsonLd={buildHomePageJsonLd(SITE_URL)}
      />

      {/* ===== HERO ===== */}
      <section className="relative overflow-hidden hero-mesh shimmer-overlay min-h-[78vh] flex flex-col">
        <div className="absolute inset-0 grid-overlay opacity-30 pointer-events-none" aria-hidden="true" />

        <div className="relative flex-1 max-w-7xl mx-auto px-4 pt-12 pb-16 sm:pt-16 sm:pb-20 w-full">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-6 items-center min-h-[60vh]">
            {/* Left: copy */}
            <div className="text-center lg:text-left order-2 lg:order-1">
              <div className="flex justify-center lg:justify-start mb-6">
                <Logo size="hero" dark />
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.08] mb-5 text-gradient-hero">
                Padho. Samjho.{' '}
                <span className="block sm:inline text-yellow-300" style={{ WebkitTextFillColor: '#fde68a' }}>
                  Score Karo.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-white/75 mb-8 max-w-lg mx-auto lg:mx-0 leading-relaxed">
                India's smartest ebook platform for active learning. Read textbooks and literature with
                <span className="text-white font-semibold"> AI tools</span>,
                highlights, notes, quizzes, flashcards, and progress tracking — all in your browser.
              </p>

              <div className="grid grid-cols-3 gap-2 max-w-lg mx-auto lg:mx-0 mb-7">
                {['Read', 'Understand', 'Revise'].map((step, index) => (
                  <div key={step} className="glass-panel-dark rounded-2xl p-3 text-center">
                    <p className="text-[10px] text-indigo-200 font-bold">0{index + 1}</p>
                    <p className="text-xs sm:text-sm text-white font-semibold">{step}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-6">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/books'}
                  className="group inline-flex items-center justify-center gap-2 px-8 py-4 bg-white text-indigo-700 font-bold rounded-2xl hover:bg-indigo-50 transition-all shadow-2xl shadow-indigo-900/40 hover:-translate-y-1 text-sm sm:text-base neon-border"
                >
                  {isAuthenticated ? 'Open Dashboard' : 'Browse Books'}
                  <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link
                  to="/books?isFree=true"
                  className="inline-flex items-center justify-center gap-2 px-8 py-4 glass-panel-dark text-white font-semibold rounded-2xl hover:bg-white/15 transition-all text-sm sm:text-base"
                >
                  <FiUnlock /> Free Books
                </Link>
              </div>

              <div className="flex items-center justify-center lg:justify-start gap-2 text-white/45 text-xs">
                <FiStar className="text-yellow-400" />
                <span>Trusted by 10,000+ active readers across India</span>
              </div>
            </div>

            {/* Right: 3D book scene */}
            <div className="order-1 lg:order-2 flex items-center justify-center">
              <BookStack3D books={[...featuredBooks, ...freeBooks]} />
            </div>
          </div>
        </div>

        {/* Wave divider */}
        <div className="relative mt-auto">
          <svg viewBox="0 0 1440 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path d="M0 80L60 68C120 56 240 32 360 24C480 16 600 24 720 32C840 40 960 48 1080 44C1200 40 1320 24 1380 16L1440 8V80H0Z" fill="#070b14" />
          </svg>
        </div>
      </section>

      <SmartStudyingSection />

      <StudyOSSection />

      {/* ===== CONTINUE READING (authenticated) ===== */}
      {continueReading.length > 0 && (
        <section className="py-10 sm:py-12 bg-gradient-to-b from-white to-gray-50">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                <FiBookOpen className="text-indigo-600 text-sm" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Welcome back{user?.name ? `, ${user.name}` : ''}!
                </h2>
                <p className="text-xs text-gray-500">Pick up where you left off</p>
              </div>
            </div>
            <BookGrid books={continueReading} />
          </div>
        </section>
      )}

      {/* ===== AI RECOMMENDATIONS (authenticated) ===== */}
      {isAuthenticated && (
        <section className="py-10 sm:py-12 bg-white">
          <div className="max-w-7xl mx-auto px-4">
            <RecommendationCarousel />
          </div>
        </section>
      )}

      {/* ===== CATEGORIES ===== */}
      {categories.length > 0 && (
        <section className="py-12 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Explore Categories</h2>
              <Link to="/books" className="text-indigo-600 hover:text-indigo-700 text-sm font-medium flex items-center gap-1">
                All books <FiChevronRight className="text-xs" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {categories.map((cat) => (
                <Link
                  key={cat._id}
                  to={getCategoryPath(cat)}
                  className="group bg-white border border-gray-200 rounded-2xl p-4 text-center hover:border-indigo-300 hover:shadow-md transition-all"
                >
                  <div className="w-12 h-12 mx-auto mb-3 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <FiBookOpen className="text-indigo-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900 text-sm">{cat.name}</h3>
                  <p className="text-xs text-gray-400 mt-0.5">{cat.bookCount} books</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ===== LATEST BOOKS ===== */}
      {featuredBooks.length > 0 && (
        <section className="py-12 bg-white">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Latest Books</h2>
                <p className="text-xs text-gray-500 mt-0.5">Fresh additions to the library</p>
              </div>
              <Link to="/books" className="px-4 py-2 bg-indigo-50 text-indigo-600 text-sm font-medium rounded-xl hover:bg-indigo-100 transition-colors flex items-center gap-1">
                View all <FiArrowRight className="text-xs" />
              </Link>
            </div>
            <BookGrid books={featuredBooks} />
          </div>
        </section>
      )}

      {/* ===== FREE BOOKS ===== */}
      {freeBooks.length > 0 && (
        <section className="py-12 bg-gradient-to-b from-gray-50 to-white">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <FiUnlock className="text-green-600 text-sm" />
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Free Books</h2>
                  <p className="text-xs text-gray-500 mt-0.5">Start reading without any cost</p>
                </div>
              </div>
              <Link to="/books?isFree=true" className="px-4 py-2 bg-green-50 text-green-700 text-sm font-medium rounded-xl hover:bg-green-100 transition-colors flex items-center gap-1">
                See all <FiArrowRight className="text-xs" />
              </Link>
            </div>
            <BookGrid books={freeBooks} />
          </div>
        </section>
      )}

      {/* ===== TRUST STATS ===== */}
      <section className="py-10 sm:py-12 mesh-bg">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-6">
            <span className="inline-block px-3 py-1 bg-white/70 text-indigo-600 text-xs font-bold rounded-full mb-2">
              PLATFORM SNAPSHOT
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">Trusted study scale</h2>
            <p className="text-sm text-gray-500 mt-2">
              A growing study library with AI tools, progress tracking, and daily student activity.
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 perspective-scene">
            {stats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="glass-panel depth-card rounded-2xl p-5 text-center">
                <div className="w-11 h-11 mx-auto mb-3 bg-indigo-500/10 ring-1 ring-indigo-500/20 rounded-xl flex items-center justify-center">
                  <Icon className="text-indigo-600 text-lg" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">{value}</p>
                <p className="text-xs text-gray-500 mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA BANNER ===== */}
      {!isAuthenticated && (
        <section className="py-16 sm:py-20">
          <div className="max-w-4xl mx-auto px-4">
            <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 to-purple-600 rounded-3xl p-8 sm:p-12 text-center">
              <div className="absolute inset-0 opacity-10">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full blur-3xl" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-yellow-400 rounded-full blur-3xl" />
              </div>
              <div className="relative">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">
                  Ready to study smarter?
                </h2>
                <p className="text-white/80 mb-6 max-w-md mx-auto text-sm sm:text-base">
                  Join thousands of students who read, learn, and score better with StudyWithPathShala.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-white text-indigo-600 font-bold rounded-2xl hover:bg-indigo-50 transition-all shadow-lg text-sm sm:text-base"
                  >
                    Get Started Free <FiArrowRight />
                  </Link>
                  <Link
                    to="/pricing"
                    className="inline-flex items-center justify-center gap-2 px-8 py-3.5 border-2 border-white/40 text-white font-semibold rounded-2xl hover:bg-white/10 transition-all text-sm sm:text-base"
                  >
                    View Plans
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <SeoFaqSection faq={getPublicSeoForPath('/', SITE_URL)?.faq} />

      {/* ===== VENDOR CTA ===== */}
      <section className="py-10 bg-gray-50 border-t border-gray-200">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <p className="text-gray-500 text-sm mb-2">Are you a publisher or author?</p>
          <Link
            to="/sell-books"
            className="inline-flex items-center gap-2 text-indigo-600 font-semibold hover:text-indigo-700 text-sm"
          >
            Sell books or onboard your university <FiArrowRight className="text-xs" />
          </Link>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="bg-gray-900 text-gray-400 py-10">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Logo size="small" dark />
            <div className="flex items-center gap-6 text-xs">
              <Link to="/books" className="hover:text-white transition-colors">Books</Link>
              <Link to="/pricing" className="hover:text-white transition-colors">Pricing</Link>
              <Link to="/sell-books" className="hover:text-white transition-colors">Sell Books</Link>
            </div>
            <p className="text-xs text-gray-500">
              &copy; {new Date().getFullYear()} StudyWithPathShala
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
