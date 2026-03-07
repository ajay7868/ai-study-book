import { useState } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiZoomIn,
  FiZoomOut,
  FiArrowLeft,
  FiMoreHorizontal,
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

const ReaderControls = ({ currentPage, totalPages, zoom, onPageChange, onZoomChange, isRtl = false, extraButtons }) => {
  const [pageInput, setPageInput] = useState('');
  const [showMore, setShowMore] = useState(false);
  const navigate = useNavigate();

  const handlePageSubmit = (e) => {
    e.preventDefault();
    const num = parseInt(pageInput);
    if (num >= 1 && num <= totalPages) {
      onPageChange(num);
      setPageInput('');
    }
  };

  return (
    <div className="w-full bg-gray-800 border-b border-gray-700 sticky top-0 z-30" role="toolbar" aria-label="Reader controls">
      {/* Main toolbar row */}
      <div className="px-2 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between">
        {/* Back button */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-gray-300 hover:text-white text-sm min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] justify-center shrink-0"
          aria-label="Go back"
        >
          <FiArrowLeft className="text-lg" />
          <span className="hidden md:inline">Back</span>
        </button>

        {/* Page navigation - centered */}
        <div className={`flex items-center gap-1 ${isRtl ? 'flex-row-reverse' : ''}`}>
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1.5 text-gray-300 hover:text-white disabled:opacity-30 min-w-[36px] min-h-[36px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center"
            title="Previous page"
          >
            {isRtl ? <FiChevronRight className="text-xl" /> : <FiChevronLeft className="text-xl" />}
          </button>

          <div className="flex items-center gap-1 text-gray-300 text-xs sm:text-sm">
            <form onSubmit={handlePageSubmit}>
              <input
                type="number"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                placeholder={currentPage}
                min={1}
                max={totalPages}
                className="w-10 sm:w-14 px-1 py-1 bg-gray-700 border border-gray-600 rounded text-center text-white text-xs sm:text-sm"
              />
            </form>
            <span className="text-gray-500">/</span>
            <span>{totalPages}</span>
          </div>

          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
            className="p-1.5 text-gray-300 hover:text-white disabled:opacity-30 min-w-[36px] min-h-[36px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center"
            title="Next page"
          >
            {isRtl ? <FiChevronLeft className="text-xl" /> : <FiChevronRight className="text-xl" />}
          </button>
        </div>

        {/* Right side: zoom (desktop) + more menu (mobile) */}
        <div className="flex items-center gap-0.5 shrink-0">
          {/* Zoom - desktop only */}
          <div className="hidden sm:flex items-center gap-1">
            <button
              onClick={() => onZoomChange(Math.max(0.5, zoom - 0.25))}
              className="p-1.5 text-gray-300 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Zoom out"
            >
              <FiZoomOut className="text-base" />
            </button>
            <span className="text-gray-400 text-xs w-8 text-center">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => onZoomChange(Math.min(2, zoom + 0.25))}
              className="p-1.5 text-gray-300 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Zoom in"
            >
              <FiZoomIn className="text-base" />
            </button>
          </div>

          {/* Tools toggle button */}
          <button
            onClick={() => setShowMore(!showMore)}
            className={`p-2 min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-lg transition-colors ${
              showMore ? 'text-indigo-400 bg-gray-700' : 'text-gray-300 hover:text-white'
            }`}
            aria-label="Toggle tools"
          >
            <FiMoreHorizontal className="text-lg" />
          </button>
        </div>
      </div>

      {/* Expandable tools row */}
      {showMore && (
        <div className="px-2 sm:px-4 pb-2 flex items-center gap-1 overflow-x-auto scrollbar-hide border-t border-gray-700/50 pt-1.5">
          {/* Zoom controls for mobile */}
          <div className="flex sm:hidden items-center gap-0.5 mr-1 pr-2 border-r border-gray-700">
            <button
              onClick={() => onZoomChange(Math.max(0.5, zoom - 0.25))}
              className="p-2 text-gray-300 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center"
              aria-label="Zoom out"
            >
              <FiZoomOut className="text-base" />
            </button>
            <span className="text-gray-500 text-[10px] w-7 text-center">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => onZoomChange(Math.min(2, zoom + 0.25))}
              className="p-2 text-gray-300 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center"
              aria-label="Zoom in"
            >
              <FiZoomIn className="text-base" />
            </button>
          </div>
          {extraButtons}
        </div>
      )}
    </div>
  );
};

export default ReaderControls;
