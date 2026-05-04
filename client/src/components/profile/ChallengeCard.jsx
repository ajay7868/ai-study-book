import { FiTarget, FiCheck, FiTrash2 } from 'react-icons/fi';

const ChallengeCard = ({ challenge, onDelete }) => {
  const progress = challenge.target > 0
    ? Math.min(100, Math.round((challenge.current / challenge.target) * 100))
    : 0;
  const daysLeft = Math.max(0, Math.ceil((new Date(challenge.endDate) - Date.now()) / (1000 * 60 * 60 * 24)));
  const isExpired = daysLeft === 0 && !challenge.isCompleted;

  const TYPE_LABELS = {
    books_count: 'books',
    pages_count: 'pages',
    hours_count: 'hours',
    streak_days: 'day streak',
  };

  return (
    <div className={`bg-white border rounded-xl p-4 ${challenge.isCompleted ? 'border-green-300 bg-green-50' : isExpired ? 'border-red-200 bg-red-50' : 'border-gray-200'}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          {challenge.isCompleted ? (
            <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
              <FiCheck className="text-green-600" />
            </div>
          ) : (
            <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
              <FiTarget className="text-indigo-600 text-sm" />
            </div>
          )}
          <div>
            <h3 className="text-sm font-semibold text-gray-900">{challenge.title}</h3>
            <p className="text-xs text-gray-500">
              {challenge.current}/{challenge.target} {TYPE_LABELS[challenge.type] || challenge.type}
            </p>
          </div>
        </div>
        {onDelete && (
          <button
            onClick={() => onDelete(challenge._id)}
            className="text-gray-400 hover:text-red-500 p-1"
            aria-label="Delete challenge"
          >
            <FiTrash2 className="text-sm" />
          </button>
        )}
      </div>

      {/* Progress bar */}
      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden mb-2">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            challenge.isCompleted ? 'bg-green-500' : 'bg-indigo-500'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className={`font-medium ${challenge.isCompleted ? 'text-green-600' : isExpired ? 'text-red-500' : 'text-indigo-600'}`}>
          {progress}%
        </span>
        <span className="text-gray-400">
          {challenge.isCompleted
            ? `Completed ${new Date(challenge.completedAt).toLocaleDateString()}`
            : isExpired
              ? 'Expired'
              : `${daysLeft} day${daysLeft !== 1 ? 's' : ''} left`
          }
        </span>
      </div>
    </div>
  );
};

export default ChallengeCard;
