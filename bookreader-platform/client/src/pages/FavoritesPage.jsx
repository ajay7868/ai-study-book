import { useState, useEffect } from 'react';
import { getFavorites } from '../api/favoriteApi';
import BookGrid from '../components/books/BookGrid';
import Pagination from '../components/common/Pagination';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import { FiHeart } from 'react-icons/fi';

const FavoritesPage = () => {
  const [books, setBooks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchFavorites = async () => {
      setLoading(true);
      try {
        const res = await getFavorites({ page });
        setBooks(res.data.data.books);
        setPagination(res.data.data.pagination);
      } catch {
        setBooks([]);
      } finally {
        setLoading(false);
      }
    };
    fetchFavorites();
  }, [page]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">My Favorites</h1>
      {loading ? (
        <Loader />
      ) : books.length === 0 ? (
        <EmptyState
          icon={FiHeart}
          title="No favorites yet"
          description="Books you mark as favorite will appear here. Browse books and tap the heart icon to save your favorites."
          actionLabel="Browse Books"
          actionLink="/books"
        />
      ) : (
        <>
          <BookGrid books={books} />
          <Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};

export default FavoritesPage;
