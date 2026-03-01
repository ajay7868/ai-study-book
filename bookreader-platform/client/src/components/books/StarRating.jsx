import { FiStar } from 'react-icons/fi';
import { FaStar, FaStarHalfAlt } from 'react-icons/fa';

const StarRating = ({ rating = 0, size = 'sm', interactive = false, onRate }) => {
  const sizeClass = size === 'sm' ? 'text-sm' : size === 'md' ? 'text-lg' : 'text-2xl';

  const renderStar = (index) => {
    const filled = rating >= index + 1;
    const half = !filled && rating >= index + 0.5;

    if (interactive) {
      return (
        <button
          key={index}
          type="button"
          onClick={() => onRate?.(index + 1)}
          className={`${sizeClass} transition-colors ${
            filled ? 'text-amber-400' : 'text-gray-300 hover:text-amber-300'
          }`}
        >
          {filled ? <FaStar /> : <FiStar />}
        </button>
      );
    }

    return (
      <span key={index} className={`${sizeClass} ${filled || half ? 'text-amber-400' : 'text-gray-300'}`}>
        {filled ? <FaStar /> : half ? <FaStarHalfAlt /> : <FiStar />}
      </span>
    );
  };

  return (
    <div className="flex items-center gap-0.5">
      {[0, 1, 2, 3, 4].map(renderStar)}
    </div>
  );
};

export default StarRating;
