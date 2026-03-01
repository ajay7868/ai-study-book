import { useState, useEffect } from 'react';
import { getWishlist } from '../api/wishlistApi';
import BookGrid from '../components/books/BookGrid';
import Pagination from '../components/common/Pagination';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import { FiShoppingBag } from 'react-icons/fi';

const WishlistPage = () => {
  const [books, setBooks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const res = await getWishlist({ page });
        setBooks(res.data.data.books);
        setPagination(res.data.data.pagination);
      } catch { setBooks([]); }
      finally { setLoading(false); }
    };
    fetch();
  }, [page]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">My Wishlist</h1>
      {loading ? <Loader /> : books.length === 0 ? (
        <EmptyState icon={FiShoppingBag} title="Wishlist is empty" description="Books you want to buy will appear here." actionLabel="Browse Books" actionLink="/books" />
      ) : (
        <>
          <BookGrid books={books} />
          <Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};

export default WishlistPage;
