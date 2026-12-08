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
import BookCover3D from '../components/books/BookCover3D';
import Loader from '../components/common/Loader';
import { formatPrice } from '../utils/formatters';
import SEO from '../components/common/SEO';
import ShareButton from '../components/books/ShareButton';
import OfflineDownloadButton from '../components/reader/OfflineDownloadButton';
import { validateCoupon } from '../api/couponApi';
import { getProgress } from '../api/progressApi';
import { buildAbsoluteUrl, DEFAULT_SEO_KEYWORDS, getBookPath, getCategoryPath, getPlainTextExcerpt } from '../utils/seo';
import toast from 'react-hot-toast';
import {
  FiBookOpen,
  FiUser,
  FiLayers,
  FiClock,
  FiEye,
  FiShield,
  FiArrowRight,
  FiChevronRight,
  FiCpu,
  FiEdit3,
  FiTarget,
  FiSearch,
  FiBookmark,
} from 'react-icons/fi';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
const BASE_URL = API_URL.replace('/api', '');

const STUDY_TOOLS = [
  { label: 'AI Summary', icon: FiCpu, tone: 'from-violet-500 to-purple-600' },
  { label: 'Smart Notes', icon: FiEdit3, tone: 'from-emerald-500 to-teal-600' },
  { label: 'Quiz Mode', icon: FiTarget, tone: 'from-orange-500 to-rose-600' },
  { label: 'Page Search', icon: FiSearch, tone: 'from-sky-500 to-cyan-600' },
  { label: 'Bookmarks', icon: FiBookmark, tone: 'from-indigo-500 to-blue-600' },
];

const TABS = [
  { id: 'about', label: 'About' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'qa', label: 'Q&A' },
];

const BookDetailPage = () => {
  const { slug } = useParams();
  const [book, setBook] = useState(null);
  const [relatedBooks, setRelatedBooks] = useState([]);
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('about');
  const [continuePage, setContinuePage] = useState(0);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const fetchBook = useCallback(async () => {
    try {
      const res = await getBookById(slug);
      const bookData = res.data.data.book;
      setBook(bookData);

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

  useEffect(() => {
    if (!isAuthenticated || !book?._id) {
      setContinuePage(0);
      return undefined;
    }
    let cancelled = false;
    getProgress(book._id)
      .then((res) => {
        const page = Number(res.data?.data?.progress?.lastPageRead) || 0;
        if (!cancelled) setContinuePage(page > 0 ? page : 0);
      })
      .catch(() => {
        if (!cancelled) setContinuePage(0);
      });
    return () => { cancelled = true; };
  }, [isAuthenticated, book?._id]);

  if (loading) return <Loader />;
  if (!book) return null;

  const canRead = book.isFree || book.isPurchased;
  const readTime = Math.ceil(book.totalPages * 1.5);
  const finalPrice = appliedCoupon?.finalAmount ?? book.price;
  const bookPath = getBookPath(book);
  const readPath = `/read/${book.slug || book._id}`;
  const seoDescription = getPlainTextExcerpt(
    book.description || `Read ${book.title} by ${book.author} on StudyPathShala with online preview, reviews, and study tools.`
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

  const renderPrimaryAction = () => {
    if (!isAuthenticated) {
      return (
        <Link
          to={`/login?returnUrl=${readPath}`}
          className="flex items-center justify-center gap-2 w-full sm:w-auto px-7 py-3.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-all shadow-md shadow-indigo-200 hover:-translate-y-0.5"
        >
          <FiBookOpen /> Login to Read
        </Link>
      );
    }

    if (continuePage > 0) {
      return (
        <Link
          to={`${readPath}?page=${continuePage}`}
          className="flex items-center justify-center gap-2 w-full sm:w-auto px-7 py-3.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-all shadow-md shadow-indigo-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
        >
          <FiBookOpen /> Continue
        </Link>
      );
    }

    if (canRead) {
      return (
        <Link
          to={readPath}
          className="flex items-center justify-center gap-2 w-full sm:w-auto px-7 py-3.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-all shadow-md shadow-indigo-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
        >
          <FiBookOpen /> Read Now
        </Link>
      );
    }

    return (
      <Link
        to={readPath}
        className="flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3.5 border border-gray-300 text-gray-700 font-medium rounded-xl hover:bg-gray-50 transition-all"
      >
        <FiEye /> Preview {book.previewPages} pages
      </Link>
    );
  };

  const renderPurchaseBlock = () => {
    if (book.isFree || canRead) return null;

    return (
      <div className="book-purchase-glass rounded-2xl p-4 sm:p-5 mt-4">
        <div className="mb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-gray-900">Buy this book</p>
            <p className="text-xs text-gray-500">Apply a coupon before checkout</p>
          </div>
          <div className="text-left sm:text-right">
            {appliedCoupon && appliedCoupon.discountAmount > 0 && (
              <p className="text-xs text-gray-400 line-through">{formatPrice(book.price)}</p>
            )}
            <p className="text-xl font-bold text-gray-900">{formatPrice(finalPrice)}</p>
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
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm uppercase tracking-[0.18em] text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
          {appliedCoupon ? (
            <button
              type="button"
              onClick={handleRemoveCoupon}
              className="rounded-xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Remove
            </button>
          ) : (
            <button
              type="button"
              onClick={handleApplyCoupon}
              disabled={couponLoading}
              className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {couponLoading ? 'Checking…' : 'Apply'}
            </button>
          )}
        </div>

        {appliedCoupon && (
          <p className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {appliedCoupon.code} applied — save {formatPrice(appliedCoupon.discountAmount)}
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
    );
  };

  return (
    <div className={`min-h-screen bg-gray-50 ${!canRead && !book.isFree && isAuthenticated ? 'pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-0' : ''}`}>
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
                { '@type': 'ListItem', position: 1, name: 'Home', item: buildAbsoluteUrl('/') },
                { '@type': 'ListItem', position: 2, name: 'Books', item: buildAbsoluteUrl('/books') },
                { '@type': 'ListItem', position: 3, name: book.title, item: buildAbsoluteUrl(bookPath) },
              ],
            },
          ],
        }}
      />

      {/* Hero */}
      <section className="book-detail-hero border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 pt-5 pb-8 sm:pt-8 sm:pb-12">

          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 text-xs text-gray-500 mb-5 overflow-x-auto pb-1 whitespace-nowrap" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-gray-800 transition-colors shrink-0">Home</Link>
            <FiChevronRight className="shrink-0 text-gray-400" />
            <Link to="/books" className="hover:text-gray-800 transition-colors shrink-0">Books</Link>
            {book.category && (
              <>
                <FiChevronRight className="shrink-0 text-gray-400" />
                <Link to={getCategoryPath(book.category)} className="hover:text-gray-800 transition-colors shrink-0">
                  {book.category.name}
                </Link>
              </>
            )}
            <FiChevronRight className="shrink-0 text-gray-400" />
            <span className="text-gray-700 truncate max-w-[140px]">{book.title}</span>
          </nav>

          {/* ── MOBILE layout: flat cover card + info stacked ── */}
          <div className="flex flex-col items-center gap-5 sm:hidden">
            {/* Cover — simple flat image card on mobile */}
            <div className="w-40 shrink-0 rounded-2xl overflow-hidden shadow-2xl ring-1 ring-gray-200 aspect-[3/4]">
              {book.coverImage ? (
                <img
                  src={`${BASE_URL}/uploads/${book.coverImage}`}
                  alt={book.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-100 to-purple-100`}>
                  <span className="text-5xl font-black text-indigo-300">{book.title.charAt(0)}</span>
                </div>
              )}
            </div>

            {/* Info block — centered on mobile */}
            <div className="w-full text-center">
              {book.category && (
                <Link to={getCategoryPath(book.category)} className="inline-flex items-center gap-1 text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full font-medium mb-2">
                  <FiLayers className="text-[10px]" /> {book.category.name}
                </Link>
              )}
              <h1 className="text-2xl font-extrabold text-gray-900 mb-1 leading-tight">{book.title}</h1>
              <p className="text-sm text-gray-500 flex items-center justify-center gap-1.5 mb-3">
                <FiUser className="text-gray-400" /> {book.author}
              </p>
              {book.totalReviews > 0 && (
                <div className="flex items-center justify-center gap-1.5 mb-3">
                  <StarRating rating={book.averageRating} size="sm" />
                  <span className="text-xs font-semibold text-gray-700">{book.averageRating.toFixed(1)}</span>
                  <span className="text-xs text-gray-400">({book.totalReviews})</span>
                </div>
              )}

              {/* Stats — 3 equal columns */}
              <div className="grid grid-cols-3 gap-2 mb-4">
                <div className="book-detail-stat rounded-xl px-2 py-2 text-center">
                  <p className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Pages</p>
                  <p className="text-xs font-bold text-gray-900">{book.totalPages}</p>
                </div>
                <div className="book-detail-stat rounded-xl px-2 py-2 text-center">
                  <p className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">~Min</p>
                  <p className="text-xs font-bold text-gray-900">{readTime}</p>
                </div>
                <div className="book-detail-stat rounded-xl px-2 py-2 text-center">
                  <p className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Access</p>
                  <p className="text-xs font-bold text-gray-900">
                    {book.isFree ? 'Free' : canRead ? 'Owned' : `${book.previewPages}p`}
                  </p>
                </div>
              </div>

              {/* Price row */}
              <div className="flex items-center justify-center gap-3 mb-4">
                {book.isFree ? (
                  <span className="px-4 py-1.5 bg-emerald-100 text-emerald-700 font-bold rounded-full text-sm">Free</span>
                ) : (
                  <span className="text-2xl font-extrabold text-gray-900">{formatPrice(book.price)}</span>
                )}
                {book.isPurchased && (
                  <span className="flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full">
                    <FiShield className="text-[10px]" /> Purchased
                  </span>
                )}
                {isAuthenticated && <FavoriteButton bookId={book._id} isFavorited={book.isFavorited} />}
              </div>

              {/* CTA */}
              <div className="flex flex-col gap-2.5">
                {renderPrimaryAction()}
                <ShareButton book={book} />
              </div>
              {renderPurchaseBlock()}
              {/* Offline download */}
              {(book.isFree || canRead) && (
                <div className="mt-3">
                  <OfflineDownloadButton bookId={book._id} variant="detail" />
                </div>
              )}
            </div>
          </div>

          {/* ── DESKTOP / TABLET layout: 3D cover + details side-by-side ── */}
          <div className="hidden sm:grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* 3D Cover */}
            <div className="sm:col-span-4 lg:col-span-5">
              <BookCover3D
                title={book.title}
                author={book.author}
                subtitle={book.category?.name}
                coverImage={book.coverImage ? `${BASE_URL}/uploads/${book.coverImage}` : null}
              />
            </div>

            {/* Details */}
            <div className="sm:col-span-8 lg:col-span-7 text-left">
              {book.category && (
                <Link
                  to={getCategoryPath(book.category)}
                  className="inline-flex items-center gap-1 text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full font-medium hover:bg-indigo-100 transition-colors mb-3"
                >
                  <FiLayers className="text-[10px]" /> {book.category.name}
                </Link>
              )}

              <h1 className="text-3xl lg:text-4xl font-extrabold text-gray-900 mb-2 leading-tight">{book.title}</h1>

              <p className="text-base text-gray-500 flex items-center gap-2 mb-4">
                <FiUser className="text-sm text-gray-400" /> {book.author}
              </p>

              {book.totalReviews > 0 && (
                <div className="flex items-center gap-2 mb-5">
                  <StarRating rating={book.averageRating} size="md" />
                  <span className="text-sm font-semibold text-gray-800">{book.averageRating.toFixed(1)}</span>
                  <span className="text-sm text-gray-500">({book.totalReviews} reviews)</span>
                </div>
              )}

              {/* Stat chips */}
              <div className="grid grid-cols-3 gap-2.5 mb-6">
                <div className="book-detail-stat rounded-xl px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-gray-500 mb-0.5">Pages</p>
                  <p className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <FiBookOpen className="text-indigo-600" /> {book.totalPages}
                  </p>
                </div>
                <div className="book-detail-stat rounded-xl px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-gray-500 mb-0.5">Read time</p>
                  <p className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <FiClock className="text-indigo-600" /> ~{readTime} min
                  </p>
                </div>
                <div className="book-detail-stat rounded-xl px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-gray-500 mb-0.5">Access</p>
                  <p className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    {book.isFree ? <>Free to read</> : canRead ? <><FiShield className="text-emerald-600" /> Owned</> : <><FiEye className="text-indigo-600" /> {book.previewPages}p</>}
                  </p>
                </div>
              </div>

              {/* Price + favorite */}
              <div className="flex flex-wrap items-center gap-3 mb-5">
                {book.isFree ? (
                  <span className="px-4 py-1.5 bg-emerald-100 text-emerald-700 font-bold rounded-full text-sm border border-emerald-200">Free</span>
                ) : (
                  <span className="text-3xl font-extrabold text-gray-900">{formatPrice(book.price)}</span>
                )}
                {book.isPurchased && (
                  <span className="flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full border border-blue-200">
                    <FiShield className="text-[10px]" /> Purchased
                  </span>
                )}
                {isAuthenticated && <FavoriteButton bookId={book._id} isFavorited={book.isFavorited} />}
              </div>

              <div className="flex flex-row gap-3">
                {renderPrimaryAction()}
                <ShareButton book={book} />
              </div>

              {renderPurchaseBlock()}

              {/* Offline download */}
              {(book.isFree || canRead) && (
                <div className="mt-4">
                  <OfflineDownloadButton bookId={book._id} variant="detail" />
                </div>
              )}

              {/* Study tools */}
              <div className="mt-6">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">Included when you read</p>
                <div className="flex flex-wrap gap-2">
                  {STUDY_TOOLS.map(({ label, icon: Icon, tone }) => (
                    <Link
                      key={label}
                      to={canRead || isAuthenticated ? readPath : `/login?returnUrl=${readPath}`}
                      className="book-study-tool flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-gray-700"
                    >
                      <span className={`w-7 h-7 rounded-lg bg-gradient-to-br ${tone} flex items-center justify-center shrink-0`}>
                        <Icon className="text-white text-sm" />
                      </span>
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Tabbed content */}
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        <div className="sticky top-16 z-20 bg-gray-50/90 backdrop-blur-md py-2 -mx-4 px-4 sm:static sm:bg-transparent sm:backdrop-blur-none sm:p-0">
          <div className="book-detail-tabs" role="tablist" aria-label="Book sections">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`book-detail-tab ${activeTab === tab.id ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
                {tab.id === 'reviews' && book.totalReviews > 0 ? ` (${book.totalReviews})` : ''}
              </button>
            ))}
          </div>
        </div>

        <div role="tabpanel" className="book-detail-panel">
          {activeTab === 'about' && (
            <section className="glass-panel rounded-2xl border border-gray-200 p-6 sm:p-8">
              <h2 className="font-bold text-gray-900 mb-4 text-lg">About this book</h2>
              {book.description ? (
                <p className="text-gray-600 leading-relaxed whitespace-pre-line text-sm sm:text-base">
                  {book.description}
                </p>
              ) : (
                <p className="text-gray-500 text-sm">No description available for this book yet.</p>
              )}

              <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {STUDY_TOOLS.map(({ label, icon: Icon, tone }) => (
                  <div key={label} className="depth-card bento-card rounded-xl p-4 flex items-center gap-3">
                    <span className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tone} flex items-center justify-center shrink-0`}>
                      <Icon className="text-white" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{label}</p>
                      <p className="text-xs text-gray-500">Available in reader</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'reviews' && (
            <section className="glass-panel rounded-2xl border border-gray-200 p-6 sm:p-8">
              <ReviewSection bookId={book._id} />
            </section>
          )}

          {activeTab === 'qa' && (
            <section className="glass-panel rounded-2xl border border-gray-200 p-6 sm:p-8">
              <AuthorQASection bookId={book._id} />
            </section>
          )}
        </div>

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

      {!canRead && !book.isFree && isAuthenticated && (
        <div className="fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom))] left-0 right-0 bg-white border-t border-gray-200 p-3 flex items-center justify-between gap-3 z-50 md:hidden safe-area-bottom shadow-2xl">
          <div className="min-w-0">
            <p className="text-lg font-extrabold text-gray-900">{formatPrice(finalPrice)}</p>
            <p className="text-[10px] text-gray-500">{book.totalPages} pages</p>
          </div>
          <PurchaseButton
            book={book}
            couponCode={appliedCoupon?.code}
            priceOverride={finalPrice}
            onPurchaseSuccess={fetchBook}
          />
        </div>
      )}
    </div>
  );
};

export default BookDetailPage;
