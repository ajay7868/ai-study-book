import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getBooks } from '../api/bookApi';
import { getCategories } from '../api/categoryApi';
import BookGrid from '../components/books/BookGrid';
import Pagination from '../components/common/Pagination';
import Loader from '../components/common/Loader';
import MoodSearch from '../components/books/MoodSearch';
import SEO from '../components/common/SEO';
import SeoFaqSection from '../components/common/SeoFaqSection';
import { useAuth } from '../context/AuthContext';
import { FiSearch, FiX, FiFilter, FiGrid, FiList, FiBookOpen, FiSliders } from 'react-icons/fi';
import { formatPrice } from '../utils/formatters';
import { DEFAULT_SEO_KEYWORDS, getBookPath, SITE_URL } from '../utils/seo';
import { getPublicSeoForPath, getFaqGraphEntityForPath } from '../utils/seoPublicMetadata';

const BookBrowsePage = () => {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [showFilters, setShowFilters] = useState(false);
  const [showMoodSearch, setShowMoodSearch] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // grid or list

  const page = parseInt(searchParams.get('page')) || 1;
  const category = searchParams.get('category') || '';
  const isFree = searchParams.get('isFree') || '';

  useEffect(() => {
    getCategories()
      .then((res) => setCategories(res.data.data.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchBooks = async () => {
      setLoading(true);
      try {
        const params = { page, limit: 12 };
        if (category) params.category = category;
        if (search) params.search = search;
        if (isFree) params.isFree = isFree;

        const res = await getBooks(params);
        setBooks(res.data.data.books);
        setPagination(res.data.data.pagination);
      } catch {
        setBooks([]);
      } finally {
        setLoading(false);
      }
    };
    fetchBooks();
  }, [page, category, search, isFree]);

  const updateParams = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    if (key !== 'page') params.delete('page');
    setSearchParams(params);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    updateParams('search', search);
  };

  const clearAllFilters = () => {
    setSearch('');
    setSearchParams({});
  };

  const hasActiveFilters = category || isFree || search;
  const selectedCategory = categories.find((c) => c._id === category || c.slug === category);
  const pageTitle = selectedCategory
    ? `${selectedCategory.name} Books Online`
    : isFree === 'true'
      ? 'Free Books Online'
      : 'Browse Books Online';
  const pageDescription = selectedCategory
    ? `Browse ${selectedCategory.name} ebooks and books online on StudyWithPathShala. Find textbooks, notes, free books, and study material with AI-powered reading tools.`
    : 'Browse ebooks, free books, paid books, textbooks, notes, and study materials on StudyWithPathShala, an AI-powered online book platform for students.';
  const canonicalUrl = selectedCategory
    ? `/books?category=${selectedCategory.slug || selectedCategory._id}`
    : isFree
      ? `/books?isFree=${isFree}`
      : '/books';

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <SEO
        title={pageTitle}
        description={pageDescription}
        keywords={`${selectedCategory?.name || 'books'}, ${DEFAULT_SEO_KEYWORDS}, browse ebooks, online book search, AI book search`}
        url={canonicalUrl}
        robots={search ? 'noindex, follow' : 'index, follow'}
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              name: pageTitle,
              description: pageDescription,
            },
            ...(search ? [] : [getFaqGraphEntityForPath('/books', SITE_URL)].filter(Boolean)),
          ],
        }}
      />

      {/* Hero header */}
      <div className={`bg-white border-b border-gray-250/80 sticky top-16 z-30 transition-all duration-300 ${
        scrolled ? 'py-2.5 shadow-sm bg-white/95 backdrop-blur-md' : 'py-6 sm:py-8 shadow-xs'
      }`}>
        <div className="max-w-7xl mx-auto px-4">
          <div className={`flex items-center gap-3 transition-all duration-300 ${
            scrolled ? 'max-h-0 opacity-0 overflow-hidden mb-0' : 'mb-4 opacity-100'
          }`}>
            <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
              <FiBookOpen className="text-indigo-600 text-lg" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Browse Books</h1>
              <p className="text-sm text-gray-500">
                {pagination.total > 0 ? `${pagination.total} books available` : 'Discover your next read'}
              </p>
            </div>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="w-full">
            <div className="relative max-w-2xl">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title, author, or keyword..."
                className="w-full pl-12 pr-24 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {search && (
                  <button
                    type="button"
                    onClick={() => { setSearch(''); updateParams('search', ''); }}
                    className="p-2 text-gray-400 hover:text-gray-600"
                  >
                    <FiX className="text-sm" />
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 transition-colors"
                >
                  Search
                </button>
              </div>
            </div>
          </form>

          {/* Quick action buttons */}
          <div className="flex items-center gap-3 mt-4">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                showFilters ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <FiSliders className="text-sm" />
              Filters
              {hasActiveFilters && (
                <span className="w-2 h-2 bg-indigo-500 rounded-full" />
              )}
            </button>

            {isAuthenticated && (
              <button
                onClick={() => setShowMoodSearch(!showMoodSearch)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  showMoodSearch ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <span className="text-base">✨</span>
                AI Search
              </button>
            )}

            <div className="ml-auto hidden sm:flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400'}`}
              >
                <FiGrid className="text-sm" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-md transition-colors ${viewMode === 'list' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400'}`}
              >
                <FiList className="text-sm" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* AI Mood Search (expandable) */}
        {showMoodSearch && isAuthenticated && (
          <div className="mb-6 bg-white border border-gray-200 rounded-2xl p-5">
            <MoodSearch />
          </div>
        )}

        {/* Filters panel (expandable) */}
        {showFilters && (
          <div className="mb-6 bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
            {/* Categories */}
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">Category</label>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => updateParams('category', '')}
                  className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${
                    !category
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                      : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat._id}
                    onClick={() => updateParams('category', cat.slug || cat._id)}
                    className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${
                      category === cat._id || category === cat.slug
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                        : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    {cat.name}
                    <span className="ml-1 text-xs opacity-60">{cat.bookCount}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Price filter */}
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">Price</label>
              <div className="flex gap-2">
                {[
                  { value: '', label: 'All', color: 'indigo' },
                  { value: 'true', label: 'Free', color: 'green' },
                  { value: 'false', label: 'Paid', color: 'blue' },
                ].map(({ value, label, color }) => (
                  <button
                    key={value}
                    onClick={() => updateParams('isFree', value)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                      isFree === value
                        ? `bg-${color}-600 text-white shadow-md shadow-${color}-200`
                        : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clear filters */}
            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="text-sm text-red-500 hover:text-red-700 font-medium flex items-center gap-1"
              >
                <FiX className="text-xs" /> Clear all filters
              </button>
            )}
          </div>
        )}

        {/* Active filter tags */}
        {hasActiveFilters && !showFilters && (
          <div className="flex flex-wrap items-center gap-2 mb-5">
            <span className="text-xs text-gray-500">Active filters:</span>
            {selectedCategory && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-medium rounded-full">
                {selectedCategory.name}
                <button onClick={() => updateParams('category', '')} className="hover:text-indigo-900">
                  <FiX className="text-[10px]" />
                </button>
              </span>
            )}
            {isFree && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-50 text-green-700 text-xs font-medium rounded-full">
                {isFree === 'true' ? 'Free' : 'Paid'}
                <button onClick={() => updateParams('isFree', '')} className="hover:text-green-900">
                  <FiX className="text-[10px]" />
                </button>
              </span>
            )}
            {search && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-gray-100 text-gray-700 text-xs font-medium rounded-full">
                "{search}"
                <button onClick={() => { setSearch(''); updateParams('search', ''); }} className="hover:text-gray-900">
                  <FiX className="text-[10px]" />
                </button>
              </span>
            )}
          </div>
        )}

        {/* Results */}
        {loading ? (
          <Loader />
        ) : books.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FiBookOpen className="text-3xl text-gray-300" />
            </div>
            <h3 className="text-lg font-semibold text-gray-700 mb-1">No books found</h3>
            <p className="text-sm text-gray-500 mb-4">Try adjusting your search or filters</p>
            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Result count bar */}
            <div className="flex items-center justify-between mb-5">
              <p className="text-sm text-gray-500">
                Showing <span className="font-semibold text-gray-700">{books.length}</span> of{' '}
                <span className="font-semibold text-gray-700">{pagination.total}</span> books
              </p>
            </div>

            {/* Books grid or list */}
            {viewMode === 'list' ? (
              <div className="space-y-3">
                {books.map((book) => (
                  <Link
                    key={book._id}
                    to={getBookPath(book)}
                    className="flex gap-4 bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="w-20 h-28 bg-gray-100 rounded-lg overflow-hidden shrink-0">
                      {book.coverImage ? (
                        <img
                          src={`${(import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace('/api', '')}/uploads/${book.coverImage}`}
                          alt={book.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100">
                          <span className="text-2xl font-bold text-blue-300">{book.title?.charAt(0)}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 text-sm line-clamp-1">{book.title}</h3>
                      <p className="text-xs text-gray-500 mt-0.5">{book.author}</p>
                      {book.category && (
                        <span className="inline-block mt-1.5 px-2 py-0.5 text-[10px] text-indigo-600 bg-indigo-50 rounded-full font-medium">
                          {book.category.name}
                        </span>
                      )}
                      <div className="flex items-center gap-3 mt-2">
                        <span className={`text-sm font-bold ${book.isFree ? 'text-green-600' : 'text-gray-900'}`}>
                          {book.isFree ? 'Free' : formatPrice(book.price)}
                        </span>
                        {book.averageRating > 0 && (
                          <span className="text-xs text-gray-400">★ {book.averageRating.toFixed(1)}</span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <BookGrid books={books} />
            )}

            <Pagination
              page={pagination.page}
              pages={pagination.pages}
              onPageChange={(p) => updateParams('page', p)}
            />
          </>
        )}
      </div>

      {!search && (
        <SeoFaqSection faq={getPublicSeoForPath('/books', SITE_URL)?.faq} />
      )}
    </div>
  );
};

export default BookBrowsePage;
