import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getRecommendations } from '../../api/recommendationApi';
import { FiStar, FiChevronLeft, FiChevronRight } from 'react-icons/fi';

const RecommendationCarousel = () => {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scrollPos, setScrollPos] = useState(0);

  useEffect(() => {
    getRecommendations()
      .then((res) => {
        setRecommendations(res.data.data.recommendations || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || recommendations.length === 0) return null;

  return (
    <section>
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Recommended for You</h2>
      <div className="relative">
        <div
          className="flex gap-4 overflow-x-auto pb-4 scroll-smooth scrollbar-hide"
          style={{ scrollSnapType: 'x mandatory' }}
        >
          {recommendations.map((rec, idx) => {
            const book = rec.book;
            if (!book) return null;
            return (
              <Link
                key={book._id || idx}
                to={`/books/${book.slug || book._id}`}
                className="flex-shrink-0 w-48 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow group"
                style={{ scrollSnapAlign: 'start' }}
              >
                <div className="h-56 bg-gray-100 overflow-hidden">
                  {book.coverImage ? (
                    <img
                      src={book.coverImage.startsWith('http') ? book.coverImage : `${import.meta.env.VITE_API_URL?.replace('/api', '')}/${book.coverImage}`}
                      alt={book.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400 text-4xl font-bold">
                      {book.title?.[0] || '?'}
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <h3 className="text-sm font-semibold text-gray-900 line-clamp-1">{book.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{book.author}</p>
                  {book.averageRating > 0 && (
                    <div className="flex items-center gap-1 mt-1">
                      <FiStar className="text-amber-500 text-xs fill-amber-500" />
                      <span className="text-xs text-gray-600">{book.averageRating.toFixed(1)}</span>
                    </div>
                  )}
                  <p className="text-[10px] text-indigo-600 mt-1.5 line-clamp-1">{rec.reason}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default RecommendationCarousel;
