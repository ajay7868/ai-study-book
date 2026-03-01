import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getBookById } from '../api/bookApi';
import { useAuth } from '../context/AuthContext';
import FavoriteButton from '../components/books/FavoriteButton';
import PurchaseButton from '../components/payment/PurchaseButton';
import StarRating from '../components/books/StarRating';
import ReviewSection from '../components/books/ReviewSection';
import Loader from '../components/common/Loader';
import { formatPrice } from '../utils/formatters';
import SEO from '../components/common/SEO';
import AdBanner from '../components/common/AdBanner';
import ShareButton from '../components/books/ShareButton';
import { FiBookOpen, FiUser, FiLayers } from 'react-icons/fi';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const BASE_URL = API_URL.replace('/api', '');

const BookDetailPage = () => {
  const { slug } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const fetchBook = async () => {
    try {
      const res = await getBookById(slug);
      setBook(res.data.data.book);
    } catch {
      navigate('/books');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBook();
  }, [slug]);

  if (loading) return <Loader />;
  if (!book) return null;

  const canRead = book.isFree || book.isPurchased;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <SEO
        title={`${book.title} by ${book.author}`}
        description={book.description || `Read "${book.title}" by ${book.author} on StudyWithPathShala. ${book.isFree ? 'Available for free!' : `Get it for ${formatPrice(book.price)}.`}`}
        keywords={`${book.title}, ${book.author}, ${book.category?.name || ''}, read online, StudyWithPathShala`}
        ogImage={book.coverImage ? `${BASE_URL}/uploads/${book.coverImage}` : undefined}
        ogType="book"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Book',
          name: book.title,
          author: { '@type': 'Person', name: book.author },
          description: book.description,
          numberOfPages: book.totalPages,
          genre: book.category?.name,
          offers: {
            '@type': 'Offer',
            price: book.isFree ? 0 : book.price / 100,
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock',
          },
          ...(book.averageRating > 0 && {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: book.averageRating,
              reviewCount: book.totalReviews,
            },
          }),
        }}
      />
      <div className="grid md:grid-cols-[300px_1fr] gap-8">
        {/* Cover Image */}
        <div className="aspect-[3/4] bg-gray-100 rounded-xl overflow-hidden shadow-lg">
          {book.coverImage ? (
            <img
              src={`${BASE_URL}/uploads/${book.coverImage}`}
              alt={book.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100">
              <span className="text-6xl font-bold text-blue-300">
                {book.title.charAt(0)}
              </span>
            </div>
          )}
        </div>

        {/* Details */}
        <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{book.title}</h1>
              <p className="text-lg text-gray-600 flex items-center gap-2 mb-1">
                <FiUser className="text-sm" /> {book.author}
              </p>
              {book.category && (
                <Link
                  to={`/books?category=${book.category._id}`}
                  className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
                >
                  <FiLayers className="text-xs" /> {book.category.name}
                </Link>
              )}
            </div>
            {isAuthenticated && (
              <FavoriteButton bookId={book._id} isFavorited={book.isFavorited} />
            )}
          </div>

          {/* Rating */}
          {book.totalReviews > 0 && (
            <div className="flex items-center gap-2 mt-3">
              <StarRating rating={book.averageRating} size="md" />
              <span className="text-sm font-medium text-gray-700">{book.averageRating}</span>
              <span className="text-sm text-gray-400">({book.totalReviews} reviews)</span>
            </div>
          )}

          {/* Price */}
          <div className="mt-4 mb-6">
            {book.isFree ? (
              <span className="inline-block px-4 py-1.5 bg-green-100 text-green-700 font-semibold rounded-full">
                Free
              </span>
            ) : (
              <span className="text-2xl font-bold text-gray-900">
                {formatPrice(book.price)}
              </span>
            )}
            {book.isPurchased && (
              <span className="ml-3 inline-block px-3 py-1 bg-blue-100 text-blue-700 text-sm font-medium rounded-full">
                Purchased
              </span>
            )}
          </div>

          {/* Description */}
          {book.description && (
            <div className="mb-6">
              <h3 className="font-semibold text-gray-900 mb-2">Description</h3>
              <p className="text-gray-600 leading-relaxed whitespace-pre-line">
                {book.description}
              </p>
            </div>
          )}

          {/* Book info */}
          <div className="mb-6 flex gap-6 text-sm text-gray-500">
            <span>{book.totalPages} pages</span>
            {!book.isFree && !book.isPurchased && (
              <span>{book.previewPages} pages preview</span>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 max-w-md">
            {!isAuthenticated ? (
              <Link
                to={`/login?returnUrl=/read/${book.slug || book._id}`}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 transition-colors"
              >
                <FiBookOpen /> Login to Read
              </Link>
            ) : canRead ? (
              <Link
                to={`/read/${book.slug || book._id}`}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
              >
                <FiBookOpen /> Read Now
              </Link>
            ) : (
              <>
                <Link
                  to={`/read/${book.slug || book._id}`}
                  className="flex items-center justify-center gap-2 px-6 py-3 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <FiBookOpen /> Preview
                </Link>
                <PurchaseButton book={book} onPurchaseSuccess={fetchBook} />
              </>
            )}
            <ShareButton book={book} />
          </div>
        </div>
      </div>

      {/* Ad: Above reviews */}
      <AdBanner slot="book-detail" format="large-horizontal" className="mt-8" />

      {/* Reviews Section */}
      <ReviewSection bookId={book._id} />
    </div>
  );
};

export default BookDetailPage;
