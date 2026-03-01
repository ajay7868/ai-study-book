import StarRating from './StarRating';
import { formatDate } from '../../utils/formatters';

const ReviewCard = ({ review }) => {
  const displayName = review.user?.name || review.user?.phone || 'Anonymous';

  return (
    <div className="border-b border-gray-100 py-4 last:border-0">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-sm font-semibold">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">{displayName}</p>
            <p className="text-xs text-gray-400">{formatDate(review.createdAt)}</p>
          </div>
        </div>
        <StarRating rating={review.rating} size="sm" />
      </div>
      {review.text && (
        <p className="text-sm text-gray-600 leading-relaxed ml-11">{review.text}</p>
      )}
    </div>
  );
};

export default ReviewCard;
