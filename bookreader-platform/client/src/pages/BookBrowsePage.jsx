import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getBooks } from '../api/bookApi';
import { getCategories } from '../api/categoryApi';
import BookGrid from '../components/books/BookGrid';
import CategoryFilter from '../components/books/CategoryFilter';
import Pagination from '../components/common/Pagination';
import Loader from '../components/common/Loader';
import AdBanner from '../components/common/AdBanner';
import { FiSearch } from 'react-icons/fi';

const BookBrowsePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');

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

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Browse Books</h1>

      {/* Search */}
      <form onSubmit={handleSearch} className="mb-6">
        <div className="relative max-w-md">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search books by title or author..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      </form>

      {/* Category filter */}
      <div className="mb-6">
        <CategoryFilter
          categories={categories}
          selected={category}
          onSelect={(id) => updateParams('category', id)}
        />
      </div>

      {/* Ad: Top of browse */}
      <AdBanner slot="browse-top" format="horizontal" className="mb-6" />

      {/* Free filter */}
      <div className="mb-6 flex gap-2">
        <button
          onClick={() => updateParams('isFree', '')}
          className={`px-3 py-1.5 text-xs font-medium rounded-full ${
            !isFree ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'
          }`}
        >
          All
        </button>
        <button
          onClick={() => updateParams('isFree', 'true')}
          className={`px-3 py-1.5 text-xs font-medium rounded-full ${
            isFree === 'true' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600'
          }`}
        >
          Free Only
        </button>
        <button
          onClick={() => updateParams('isFree', 'false')}
          className={`px-3 py-1.5 text-xs font-medium rounded-full ${
            isFree === 'false' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'
          }`}
        >
          Paid Only
        </button>
      </div>

      {/* Results */}
      {loading ? (
        <Loader />
      ) : (
        <>
          <p className="text-sm text-gray-500 mb-4">{pagination.total} books found</p>
          <BookGrid books={books} />
          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            onPageChange={(p) => updateParams('page', p)}
          />
        </>
      )}
    </div>
  );
};

export default BookBrowsePage;
