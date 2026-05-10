import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getBookById, getBooks } from '../api/bookApi';
import { useAuth } from '../context/AuthContext';
import FavoriteButton from '../components/books/FavoriteButton';
import PurchaseButton from '../components/payment/PurchaseButton';
import StarRating from '../components/books/StarRating';
import ReviewSection from '../components/books/ReviewSection';
import AuthorQASection from '../components/books/AuthorQASection';
import BookGrid from '../components/books/BookGrid';
import Loader from '../components/common/Loader';
import { formatPrice } from '../utils/formatters';
import SEO from '../components/common/SEO';
import ShareButton from '../components/books/ShareButton';
import { validateCoupon } from '../api/couponApi';
import { buildAbsoluteUrl, DEFAULT_SEO_KEYWORDS, getBookPath, getCategoryPath, getPlainTextExcerpt } from '../utils/seo';
import toast from 'react-hot-toast';
import { FiBookOpen, FiUser, FiLayers, FiClock, FiEye, FiShield, FiArrowRight } from 'react-icons/fi';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const BASE_URL = API_URL.replace('/api', '');

const BookDetailPage = () => {
  const { slug } = useParams();
  const [book, setBook] = useState(null);
  const [relatedBooks, setRelatedBooks] = useState([]);
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [loading, setLoading] = useState(true);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const fetchBook = useCallback(async () => {
    try {
      const res = await getBookById(slug);
      const bookData = res.data.data.book;
      setBook(bookData);

      // Fetch related books by same category
      if (bookData.category?._id) {
        getBooks({ category: bookData.category._id, limit: 4 })
          .then((r) => {
            const related = r.data.data.books.filter((b) => b._id !== bookData._id);
            setRelatedBooks(related.slice(0, 4));
          })
          .catch(() => {});
      }
    } catch {
      navigate('/books');
    } finally {
      setLoading(false);
    }
  }, [navigate, slug]);

  useEffect(() => {
    fetchBook();
    window.scrollTo(0, 0);
  }, [fetchBook]);

  useEffect(() => {
    setCouponCode('');
    setAppliedCoupon(null);
  }, [book?._id]);

  if (loading) return <Loader />;
  if (!book) return null;

  const canRead = book.isFree || book.isPurchased;
  const readTime = Math.ceil(book.totalPages * 1.5); // ~1.5 min per page estimate
  const finalPrice = appliedCoupon?.finalAmount ?? book.price;
  const bookPath = getBookPath(book);
  const seoDescription = getPlainTextExcerpt(
    book.description || `Read ${book.title} by ${book.author} on StudyWithPathShala with online preview, reviews, and study tools.`
  );

  const handleApplyCoupon = async () => {
    if (!isAuthenticated) {
      navigate(`/login?returnUrl=/books/${book.slug || book._id}`);
      return;
    }

    if (!couponCode.trim()) {
      toast.error('Enter a coupon code');
      return;
    }

    setCouponLoading(true);
    try {
      const res = await validateCoupon(couponCode.trim(), book._id);
      setAppliedCoupon(res.data.data);
      setCouponCode(res.data.data.code);
      toast.success('Coupon applied');
    } catch (err) {
      setAppliedCoupon(null);
      toast.error(err.response?.data?.message || 'Coupon could not be applied');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <SEO
        title={`${book.title} by ${book.author}`}
        description={seoDescription}
        keywords={`${book.title}, ${book.author}, ${book.category?.name || ''}, ebook, read online, online textbook, ${DEFAULT_SEO_KEYWORDS}`}
        ogImage={book.coverImage ? `${BASE_URL}/uploads/${book.coverImage}` : undefined}
        ogType="book"
        url={bookPath}
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Book',
              url: buildAbsoluteUrl(bookPath),
              name: book.title,
              author: { '@type': 'Person', name: book.author },
              description: seoDescription,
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
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: 'Home',
                  item: buildAbsoluteUrl('/'),
                },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: 'Books',
                  item: buildAbsoluteUrl('/books'),
                },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: book.title,
                  item: buildAbsoluteUrl(bookPath),
                },
              ],
            },
          ],
        }}
      />

      {/* Hero section with cover */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row gap-8">
            {/* Cover Image */}
            <div className="shrink-0 mx-auto md:mx-0">
              <div className="w-52 sm:w-60 aspect-[3/4] bg-gray-100 rounded-2xl overflow-hidden shadow-xl ring-1 ring-gray-200">
                {book.coverImage ? (
                  <img
                    src={`${BASE_URL}/uploads/${book.coverImage}`}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-100 to-purple-100">
                    <span className="text-6xl font-bold text-indigo-300">
                      {book.title.charAt(0)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
              {/* Category chip */}
              {book.category && (
                <Link
                  to={getCategoryPath(book.category)}
                  className="inline-flex items-center gap-1 text-xs text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full font-medium hover:bg-indigo-100 transition-colors mb-3"
                >
                  <FiLayers className="text-[10px]" /> {book.category.name}
                </Link>
              )}

              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-2">{book.title}</h1>

              <p className="text-base text-gray-500 flex items-center gap-2 mb-3">
                <FiUser className="text-sm text-gray-400" /> {book.author}
              </p>

              {/* Rating */}
              {book.totalReviews > 0 && (
                <div className="flex items-center gap-2 mb-4">
                  <StarRating rating={book.averageRating} size="md" />
                  <span className="text-sm font-semibold text-gray-700">{book.averageRating.toFixed(1)}</span>
                  <span className="text-sm text-gray-400">({book.totalReviews} reviews)</span>
                </div>
              )}

              {/* Meta info chips */}
              <div className="flex flex-wrap items-center gap-3 mb-5 text-xs text-gray-500">
                <span className="flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
                  <FiBookOpen className="text-[10px]" /> {book.totalPages} pages
                </span>
                <span className="flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
                  <FiClock className="text-[10px]" /> ~{readTime} min read
                </span>
                {!book.isFree && !book.isPurchased && (
                  <span className="flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
                    <FiEye className="text-[10px]" /> {book.previewPages} pages preview
                  </span>
                )}
              </div>

              {/* Price section */}
              <div className="flex items-center gap-3 mb-6">
                {book.isFree ? (
                  <span className="px-4 py-1.5 bg-green-100 text-green-700 font-bold rounded-full text-sm">
                    Free
                  </span>
                ) : (
                  <span className="text-3xl font-extrabold text-gray-900">
                    {formatPrice(book.price)}
                  </span>
                )}
                {book.isPurchased && (
                  <span className="flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full">
                    <FiShield className="text-[10px]" /> Purchased
                  </span>
                )}
                {isAuthenticated && (
                  <FavoriteButton bookId={book._id} isFavorited={book.isFavorited} />
                )}
              </div>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row gap-3">
                {!isAuthenticated ? (
                  <Link
                    to={`/login?returnUrl=/read/${book.slug || book._id}`}
                    className="flex items-center justify-center gap-2 px-7 py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-200"
                  >
                    <FiBookOpen /> Login to Read
                  </Link>
                ) : canRead ? (
                  <Link
                    to={`/read/${book.slug || book._id}`}
                    className="flex items-center justify-center gap-2 px-7 py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-200"
                  >
                    <FiBookOpen /> Read Now
                  </Link>
                ) : (
                  <>
                    <Link
                      to={`/read/${book.slug || book._id}`}
                      className="flex items-center justify-center gap-2 px-6 py-3 border border-gray-300 text-gray-700 font-medium rounded-xl hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 transition-colors"
                    >
                      <FiEye /> Preview
                    </Link>
                    <div className="flex-1 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                      <div className="mb-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">Buy This Book</p>
                          <p className="text-xs text-gray-500">Apply a coupon before checkout if you have one.</p>
                        </div>
                        <div className="text-right">
                          {appliedCoupon && appliedCoupon.discountAmount > 0 && (
                            <p className="text-xs text-gray-400 line-through">{formatPrice(book.price)}</p>
                          )}
                          <p className="text-lg font-bold text-gray-900">{formatPrice(finalPrice)}</p>
                        </div>
                      </div>

                      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
                        <label htmlFor="coupon-code" className="sr-only">Coupon Code</label>
                        <input
                          id="coupon-code"
                          name="couponCode"
                          type="text"
                          autoComplete="off"
                          spellCheck={false}
                          value={couponCode}
                          onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
                          placeholder="Coupon code…"
                          className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm uppercase tracking-[0.18em] text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        />
                        {appliedCoupon ? (
                          <button
                            type="button"
                            onClick={handleRemoveCoupon}
                            className="rounded-xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                          >
                            Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleApplyCoupon}
                            disabled={couponLoading}
                            className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-50"
                          >
                            {couponLoading ? 'Checking…' : 'Apply Coupon'}
                          </button>
                        )}
                      </div>

                      {appliedCoupon && (
                        <p className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                          {appliedCoupon.code} applied. You save {formatPrice(appliedCoupon.discountAmount)}.
                        </p>
                      )}

                      <PurchaseButton
                        book={book}
                        couponCode={appliedCoupon?.code}
                        priceOverride={finalPrice}
                        onPurchaseSuccess={async () => {
                          handleRemoveCoupon();
                          await fetchBook();
                        }}
                      />
                    </div>
                  </>
                )}
                <ShareButton book={book} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content area */}
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-10">
        {/* Description */}
        {book.description && (
          <section className="bg-white rounded-2xl border border-gray-200 p-6">
            <h3 className="font-bold text-gray-900 mb-3 text-lg">About this book</h3>
            <p className="text-gray-600 leading-relaxed whitespace-pre-line text-sm">
              {book.description}
            </p>
          </section>
        )}

        {/* Reviews */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6">
          <ReviewSection bookId={book._id} />
        </section>

        {/* Author Q&A */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6">
          <AuthorQASection bookId={book._id} />
        </section>

        {/* Related Books */}
        {relatedBooks.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">More in {book.category?.name}</h2>
              <Link
                to={getCategoryPath(book.category)}
                className="text-indigo-600 text-sm font-medium flex items-center gap-1 hover:text-indigo-700"
              >
                View all <FiArrowRight className="text-xs" />
              </Link>
            </div>
            <BookGrid books={relatedBooks} />
          </section>
        )}
      </div>

      {/* Mobile sticky buy bar */}
      {!canRead && !book.isFree && isAuthenticated && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-3 flex items-center justify-between gap-3 z-20 md:hidden safe-area-bottom">
          <div>
            <p className="text-lg font-extrabold text-gray-900">{formatPrice(book.price)}</p>
            <p className="text-[10px] text-gray-500">{book.totalPages} pages</p>
          </div>
          <PurchaseButton book={book} onPurchaseSuccess={fetchBook} />
        </div>
      )}
    </div>
  );
};

export default BookDetailPage;
