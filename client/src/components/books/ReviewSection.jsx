import { useState, useEffect, useCallback } from 'react';
import { getReviews, createReview } from '../../api/reviewApi';
import { useAuth } from '../../context/AuthContext';
import StarRating from './StarRating';
import ReviewCard from './ReviewCard';
import Pagination from '../common/Pagination';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

const ReviewSection = ({ bookId }) => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Form state
  const [newRating, setNewRating] = useState(0);
  const [newText, setNewText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchReviews = useCallback(async () => {
    try {
      const res = await getReviews(bookId, { page });
      setReviews(res.data.data.reviews);
      setPagination(res.data.data.pagination);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [bookId, page]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (newRating === 0) {
      toast.error('Please select a rating');
      return;
    }

    setSubmitting(true);
    try {
      await createReview(bookId, { rating: newRating, text: newText });
      toast.success('Review submitted');
      setNewRating(0);
      setNewText('');
      setPage(1);
      fetchReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-10">
      <h2 className="text-xl font-bold text-gray-900 mb-6">
        Reviews {pagination.total > 0 && `(${pagination.total})`}
      </h2>

      {/* Submit review form */}
      <form onSubmit={handleSubmit} className="bg-gray-50 rounded-xl p-5 mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Write a review</h3>
        <div className="flex items-center gap-3 mb-3">
          <span className="text-sm text-gray-500">Your rating:</span>
          <StarRating rating={newRating} size="md" interactive onRate={setNewRating} />
          {newRating > 0 && <span className="text-sm text-gray-400">{newRating}/5</span>}
        </div>
        <textarea
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder="Share your thoughts about this book (optional)"
          rows={3}
          maxLength={1000}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm mb-3"
        />
        <button
          type="submit"
          disabled={submitting || newRating === 0}
          className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? 'Submitting...' : 'Submit Review'}
        </button>
      </form>

      {/* Review list */}
      {loading ? (
        <p className="text-gray-400 text-sm">Loading reviews...</p>
      ) : reviews.length === 0 ? (
        <p className="text-gray-400 text-sm">No reviews yet. Be the first to review!</p>
      ) : (
        <>
          <div className="divide-y divide-gray-100">
            {reviews.map((review) => (
              <ReviewCard key={review._id} review={review} />
            ))}
          </div>
          <Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};

export default ReviewSection;
