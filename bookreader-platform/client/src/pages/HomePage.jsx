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
import AdBanner from '../components/common/AdBanner';
import { FiArrowRight, FiBookOpen, FiUnlock, FiHeart, FiAward } from 'react-icons/fi';

const HomePage = () => {
  const [featuredBooks, setFeaturedBooks] = useState([]);
  const [freeBooks, setFreeBooks] = useState([]);
  const [continueReading, setContinueReading] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const { isAuthenticated } = useAuth();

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
    <div className="min-h-screen bg-gray-50">
      <SEO
        title="StudyWithPathShala"
        description="Padho. Samjho. Score Karo. Read textbooks online with AI-powered study tools — highlights, notes, quizzes & flashcards. Built for college students. Join free."
        keywords="online books, free textbooks, college books, study materials, read online, StudyWithPathShala, AI study assistant, student books, semester books, book notes, book highlights"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'StudyWithPathShala',
          url: 'https://studywithpathshala.com',
          description: 'Online book reading platform for students',
          potentialAction: {
            '@type': 'SearchAction',
            target: 'https://studywithpathshala.com/books?search={search_term_string}',
            'query-input': 'required name=search_term_string',
          },
        }}
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-blue-600 to-purple-700 text-white py-24">
        {/* Background decorations */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-10 w-72 h-72 bg-white rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-yellow-400 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 text-center">
          <div className="flex justify-center mb-6">
            <Logo size="hero" dark />
          </div>
          <p className="text-xl md:text-2xl text-white font-medium mb-3 max-w-2xl mx-auto">
            Padho. Samjho. Score Karo.
          </p>
          <p className="text-sm md:text-base text-white/90 mb-8 max-w-xl mx-auto">
            Read textbooks online with AI-powered study tools. Highlights, notes, quizzes & flashcards — all in your browser. Join
            <span className="font-semibold text-white"> free</span> today.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/books"
              className="inline-flex items-center justify-center gap-2 px-8 py-3 bg-white text-indigo-600 font-semibold rounded-xl hover:bg-indigo-50 transition-colors shadow-lg"
            >
              Browse Books <FiArrowRight />
            </Link>
            <Link
              to="/books?isFree=true"
              className="inline-flex items-center justify-center gap-2 px-8 py-3 border-2 border-white/70 text-white font-semibold rounded-xl hover:bg-white/10 transition-colors"
            >
              <FiUnlock /> Free Books
            </Link>
          </div>
          <p className="mt-6 text-sm text-white/60">
            Are you a publisher or author?{' '}
            <Link to="/vendor/register" className="text-white underline underline-offset-2 hover:text-white/90 font-medium">
              Sell your books here
            </Link>
          </p>
        </div>
      </section>

      {/* Features */}
      <section className="py-14 border-b border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 grid md:grid-cols-4 gap-8">
          <div className="text-center">
            <div className="w-14 h-14 mx-auto mb-3 bg-indigo-100 rounded-2xl flex items-center justify-center">
              <FiBookOpen className="text-2xl text-indigo-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">Read Online</h3>
            <p className="text-sm text-gray-600">
              Read directly in your browser. No downloads needed.
            </p>
          </div>
          <div className="text-center">
            <div className="w-14 h-14 mx-auto mb-3 bg-green-100 rounded-2xl flex items-center justify-center">
              <FiUnlock className="text-2xl text-green-600" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">Free Books</h3>
            <p className="text-sm text-gray-600">
              Many books are free to read without creating an account.
            </p>
          </div>
          <div className="text-center">
            <div className="w-14 h-14 mx-auto mb-3 bg-red-100 rounded-2xl flex items-center justify-center">
              <FiHeart className="text-2xl text-red-500" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">Save Favorites</h3>
            <p className="text-sm text-gray-600">
              Mark your favorite books and access them anytime.
            </p>
          </div>
          <div className="text-center">
            <div className="w-14 h-14 mx-auto mb-3 bg-amber-100 rounded-2xl flex items-center justify-center">
              <FiAward className="text-2xl text-amber-700" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">Quality Content</h3>
            <p className="text-sm text-gray-600">
              Curated collection of books across all categories.
            </p>
          </div>
        </div>
      </section>

      {/* Ad: Below hero */}
      <div className="max-w-7xl mx-auto px-4 pt-6">
        <AdBanner slot="home-top" format="horizontal" />
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12 space-y-12">
        {/* Continue Reading */}
        {continueReading.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Continue Reading</h2>
            <BookGrid books={continueReading} />
          </section>
        )}

        {/* Categories */}
        {categories.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Categories</h2>
            <div className="flex flex-wrap gap-3">
              {categories.map((cat) => (
                <Link
                  key={cat._id}
                  to={`/books?category=${cat._id}`}
                  className="px-4 py-2 bg-white border border-gray-200 rounded-full text-sm font-medium text-gray-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition-colors shadow-sm"
                >
                  {cat.name} ({cat.bookCount})
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Latest Books */}
        {featuredBooks.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900">Latest Books</h2>
              <Link to="/books" className="text-indigo-600 hover:text-indigo-700 text-sm font-medium">
                View all
              </Link>
            </div>
            <BookGrid books={featuredBooks} />
          </section>
        )}

        {/* Ad: Between sections */}
        <AdBanner slot="home-mid" format="horizontal" />

        {/* Free Books */}
        {freeBooks.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900">Free Books</h2>
              <Link
                to="/books?isFree=true"
                className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
              >
                View all
              </Link>
            </div>
            <BookGrid books={freeBooks} />
          </section>
        )}
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-sm">
            &copy; {new Date().getFullYear()} StudyWithPathShala. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
