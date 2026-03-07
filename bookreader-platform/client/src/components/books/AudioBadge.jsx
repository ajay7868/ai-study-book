import { FiHeadphones } from 'react-icons/fi';

const AudioBadge = ({ durationSeconds }) => {
  const formatDuration = (seconds) => {
    if (!seconds) return '';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m} min`;
  };

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-100 text-purple-700 text-[10px] font-medium rounded-full">
      <FiHeadphones className="text-[10px]" />
      Audio {durationSeconds ? `(${formatDuration(durationSeconds)})` : ''}
    </span>
  );
};

export default AudioBadge;
