import { Link } from 'react-router-dom';
import { formatPrice } from '../../utils/formatters';
import FavoriteButton from './FavoriteButton';
import StarRating from './StarRating';
import { useAuth } from '../../context/AuthContext';
import { getBookPath } from '../../utils/seo';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const BASE_URL = API_URL.replace('/api', '');

const BookCard = ({ book }) => {
  const { isAuthenticated } = useAuth();

  return (
    <Link
      to={getBookPath(book)}
      className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow group"
    >
      <div className="relative aspect-[3/4] bg-gray-100 overflow-hidden">
        {book.coverImage ? (
          <img
            src={`${BASE_URL}/uploads/${book.coverImage}`}
            alt={book.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100">
            <span className="text-4xl font-bold text-blue-300">
              {book.title.charAt(0)}
            </span>
          </div>
        )}

        {/* Price badge */}
        <div className="absolute top-2 left-2">
          <span
            className={`px-2 py-1 text-xs font-semibold rounded-full ${
              book.isFree
                ? 'bg-green-100 text-green-700'
                : 'bg-blue-100 text-blue-700'
            }`}
          >
            {book.isFree ? 'Free' : formatPrice(book.price)}
          </span>
        </div>

        {/* Favorite button */}
        {isAuthenticated && (
          <div className="absolute top-2 right-2">
            <FavoriteButton bookId={book._id} isFavorited={book.isFavorited} />
          </div>
        )}
      </div>

      <div className="p-3">
        <h3 className="font-semibold text-gray-900 text-sm line-clamp-2 mb-1">
          {book.title}
        </h3>
        <p className="text-xs text-gray-500">{book.author}</p>
        {book.averageRating > 0 && (
          <div className="flex items-center gap-1 mt-1">
            <StarRating rating={book.averageRating} size="sm" />
            <span className="text-xs text-gray-400">({book.totalReviews})</span>
          </div>
        )}
        {book.category && (
          <span className="inline-block mt-2 px-2 py-0.5 text-xs text-gray-500 bg-gray-100 rounded-full">
            {book.category.name}
          </span>
        )}
        {/* Reading progress bar */}
        {book.progress > 0 && (
          <div className="mt-2">
            <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
              <span>{book.progress}% read</span>
            </div>
            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all"
                style={{ width: `${book.progress}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </Link>
  );
};

export default BookCard;
