import { FiClock } from 'react-icons/fi';

const ReadingEstimator = ({ estimate }) => {
  if (!estimate) return null;

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 bg-gray-800/90 backdrop-blur-sm text-gray-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 z-10 shadow-lg border border-gray-700/50">
      <FiClock className="text-indigo-400" />
      <span>{estimate}</span>
    </div>
  );
};

export default ReadingEstimator;
