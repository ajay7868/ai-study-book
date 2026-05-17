import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getBooks } from '../api/bookApi';
import { getCategories } from '../api/categoryApi';
import { getContinueReading } from '../api/progressApi';
import { useAuth } from '../context/AuthContext';
import BookGrid from '../components/books/BookGrid';
import Loader from '../components/common/Loader';
import Logo from '../components/common/Logo';
import SEO from '../components/common/SEO';
import SeoFaqSection from '../components/common/SeoFaqSection';
import RecommendationCarousel from '../components/books/RecommendationCarousel';
import { DEFAULT_SEO_KEYWORDS, getCategoryPath, SITE_URL } from '../utils/seo';
import { getPublicSeoForPath, buildHomePageJsonLd } from '../utils/seoPublicMetadata';
import {
  FiArrowRight, FiBookOpen, FiCpu, FiHeadphones, FiEdit3,
  FiTarget, FiUsers, FiTrendingUp, FiZap, FiStar, FiUnlock,
  FiChevronRight,
} from 'react-icons/fi';

const STATS = [
  { label: 'Books Available', value: '500+', icon: FiBookOpen },
  { label: 'Active Readers', value: '10K+', icon: FiUsers },
  { label: 'AI Study Tools', value: '8', icon: FiCpu },
  { label: 'Pages Read Daily', value: '50K+', icon: FiTrendingUp },
];

const FEATURES = [
  {
    icon: FiCpu,
    title: 'AI Study Assistant',
    desc: 'Ask questions, get summaries, quizzes & flashcards from any page — powered by AI.',
    color: 'purple',
    bg: 'bg-purple-50',
    iconBg: 'bg-purple-100',
    iconColor: 'text-purple-600',
  },
  {
    icon: FiHeadphones,
    title: 'Listen & Learn',
    desc: 'Text-to-speech with multiple voices. Follow along as the book reads to you.',
    color: 'green',
    bg: 'bg-green-50',
    iconBg: 'bg-green-100',
    iconColor: 'text-green-600',
  },
  {
    icon: FiEdit3,
    title: 'Highlights & Notes',
    desc: 'Highlight text in 5 colors, take notes, bookmark pages. All synced to your account.',
    color: 'amber',
    bg: 'bg-amber-50',
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-600',
  },
  {
    icon: FiTarget,
    title: 'Reading Challenges',
    desc: 'Set goals, track streaks, earn badges. Build a daily reading habit like Duolingo.',
    color: 'rose',
    bg: 'bg-rose-50',
    iconBg: 'bg-rose-100',
    iconColor: 'text-rose-600',
  },
  {
    icon: FiUsers,
    title: 'Social Learning',
    desc: 'Follow readers, share reading lists, join study groups. Learn together.',
    color: 'blue',
    bg: 'bg-blue-50',
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600',
  },
  {
    icon: FiZap,
    title: 'AI Search',
    desc: 'Search by mood — "something fun to read" or "help me prepare for exams".',
    color: 'indigo',
    bg: 'bg-indigo-50',
    iconBg: 'bg-indigo-100',
    iconColor: 'text-indigo-600',
  },
];

const HomePage = () => {
  const [featuredBooks, setFeaturedBooks] = useState([]);
  const [freeBooks, setFreeBooks] = useState([]);
  const [continueReading, setContinueReading] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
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
      <section className="relative overflow-hidden">
        {/* Gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-blue-600 to-purple-700" />

        {/* Animated decorations */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-20 -left-20 w-80 h-80 bg-white/5 rounded-full blur-2xl animate-pulse" />
          <div className="absolute top-20 right-10 w-64 h-64 bg-purple-400/10 rounded-full blur-3xl" />
          <div className="absolute bottom-10 left-1/3 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl" />
          {/* Floating dots */}
          <div className="absolute top-1/4 right-1/4 w-2 h-2 bg-yellow-400 rounded-full opacity-60" />
          <div className="absolute top-1/3 left-1/5 w-1.5 h-1.5 bg-white rounded-full opacity-40" />
          <div className="absolute bottom-1/4 right-1/3 w-2.5 h-2.5 bg-amber-300 rounded-full opacity-50" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 pt-16 pb-20 sm:pt-24 sm:pb-28">
          <div className="text-center max-w-3xl mx-auto">
            {/* Logo */}
            <div className="flex justify-center mb-8">
              <Logo size="hero" dark />
            </div>

            {/* Tagline */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white leading-tight mb-4">
              Padho. Samjho. <span className="text-yellow-300">Score Karo.</span>
            </h1>

            <p className="text-base sm:text-lg text-white/80 mb-8 max-w-xl mx-auto leading-relaxed">
              India's smartest ebook and online book platform. Read textbooks with
              <span className="text-white font-semibold"> AI study tools</span>,
              highlights, notes, quizzes & flashcards — all in your browser.
            </p>

            {/* CTA buttons */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
              <Link
                to={isAuthenticated ? '/dashboard' : '/books'}
                className="group inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-white text-indigo-600 font-bold rounded-2xl hover:bg-indigo-50 transition-all shadow-xl shadow-black/10 text-sm sm:text-base"
              >
                {isAuthenticated ? 'Start Studying' : 'Browse Books'}
                <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/books?isFree=true"
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 border-2 border-white/40 text-white font-semibold rounded-2xl hover:bg-white/10 transition-all text-sm sm:text-base"
              >
                <FiUnlock /> Free Books
              </Link>
            </div>

            {/* Trust badge */}
            <div className="flex items-center justify-center gap-2 text-white/50 text-xs">
              <FiStar className="text-yellow-400" />
              <span>Trusted by 10,000+ college students across India</span>
            </div>
          </div>
        </div>

        {/* Wave divider */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 80" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path d="M0 80L60 68C120 56 240 32 360 24C480 16 600 24 720 32C840 40 960 48 1080 44C1200 40 1320 24 1380 16L1440 8V80H0Z" fill="white" />
          </svg>
        </div>
      </section>

      {/* ===== STATS BAR ===== */}
      <section className="py-8 sm:py-10">
        <div className="max-w-5xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {STATS.map(({ label, value, icon: Icon }) => (
              <div key={label} className="text-center">
                <div className="w-10 h-10 mx-auto mb-2 bg-indigo-50 rounded-xl flex items-center justify-center">
                  <Icon className="text-indigo-600" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold text-gray-900">{value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CONTINUE READING (authenticated) ===== */}
      {continueReading.length > 0 && (
        <section className="py-8 bg-gradient-to-b from-white to-gray-50">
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
        <section className="py-8 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4">
            <RecommendationCarousel />
          </div>
        </section>
      )}

      {/* ===== FEATURES GRID ===== */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-600 text-xs font-semibold rounded-full mb-3">
              WHY STUDENTS LOVE US
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-3">
              Not just reading. <span className="text-indigo-600">Smart studying.</span>
            </h2>
            <p className="text-gray-500 max-w-lg mx-auto text-sm">
              Every tool you need to read, understand, and score better — built right into the reader.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {FEATURES.map(({ icon: Icon, title, desc, bg, iconBg, iconColor }) => (
              <div
                key={title}
                className={`${bg} rounded-2xl p-6 hover:shadow-lg transition-shadow border border-transparent hover:border-gray-200`}
              >
                <div className={`w-11 h-11 ${iconBg} rounded-xl flex items-center justify-center mb-4`}>
                  <Icon className={`text-lg ${iconColor}`} />
                </div>
                <h3 className="font-bold text-gray-900 mb-1.5">{title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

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
