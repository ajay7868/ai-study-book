import { useState, useEffect, useCallback } from 'react';
import { getAdminReviews, moderateReview, adminDeleteReview } from '../../api/reviewApi';
import { formatDate } from '../../utils/formatters';
import StarRating from '../../components/books/StarRating';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';
import toast from 'react-hot-toast';
import { FiCheck, FiX, FiTrash2 } from 'react-icons/fi';

const AdminReviewsPage = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [filter, setFilter] = useState('');

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page };
      if (filter === 'reported') params.isReported = 'true';
      if (filter === 'pending') params.isApproved = 'false';
      const res = await getAdminReviews(params);
      setReviews(res.data.data.reviews);
      setPagination(res.data.data.pagination);
    } catch {
      toast.error('Failed to load reviews');
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleModerate = async (id, approve) => {
    try {
      await moderateReview(id, approve);
      toast.success(approve ? 'Review approved' : 'Review rejected');
      fetchReviews();
    } catch {
      toast.error('Failed to moderate review');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this review?')) return;
    try {
      await adminDeleteReview(id);
      toast.success('Review deleted');
      fetchReviews();
    } catch {
      toast.error('Failed to delete review');
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Reviews</h1>

      <div className="flex gap-2 mb-4">
        {['', 'reported', 'pending'].map((f) => (
          <button
            key={f}
            onClick={() => { setFilter(f); setPage(1); }}
            className={`px-3 py-1.5 text-xs font-medium rounded-full ${
              filter === f ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            {f === '' ? 'All' : f === 'reported' ? 'Reported' : 'Pending'}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader />
      ) : reviews.length === 0 ? (
        <p className="text-gray-500 text-sm">No reviews found</p>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-gray-50">
              <tr className="text-left text-gray-500">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Book</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Review</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {reviews.map((review) => (
                <tr key={review._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-900">
                    {review.user?.name || review.user?.phone || 'N/A'}
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-[150px] truncate">
                    {review.book?.title || 'N/A'}
                  </td>
                  <td className="px-4 py-3">
                    <StarRating rating={review.rating} size="sm" />
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-[200px] truncate">
                    {review.text || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      {review.isApproved ? (
                        <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full">Approved</span>
                      ) : (
                        <span className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded-full">Pending</span>
                      )}
                      {review.isReported && (
                        <span className="px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded-full">Reported</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{formatDate(review.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {!review.isApproved && (
                        <button
                          onClick={() => handleModerate(review._id, true)}
                          className="p-1.5 text-green-600 hover:bg-green-50 rounded"
                          title="Approve"
                        >
                          <FiCheck />
                        </button>
                      )}
                      {review.isApproved && (
                        <button
                          onClick={() => handleModerate(review._id, false)}
                          className="p-1.5 text-yellow-600 hover:bg-yellow-50 rounded"
                          title="Reject"
                        >
                          <FiX />
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(review._id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                        title="Delete"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} />
    </div>
  );
};

export default AdminReviewsPage;
