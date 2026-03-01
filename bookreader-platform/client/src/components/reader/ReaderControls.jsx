import { useState } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiZoomIn,
  FiZoomOut,
  FiArrowLeft,
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

const ReaderControls = ({ currentPage, totalPages, zoom, onPageChange, onZoomChange, extraButtons }) => {
  const [pageInput, setPageInput] = useState('');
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
    <div className="w-full bg-gray-800 border-b border-gray-700 px-2 sm:px-4 py-2 flex items-center justify-between">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-gray-300 hover:text-white text-sm min-w-[44px] min-h-[44px] justify-center"
      >
        <FiArrowLeft className="text-lg" />
        <span className="hidden sm:inline">Back</span>
      </button>

      <div className="flex items-center gap-1 sm:gap-3">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="p-2 sm:p-1.5 text-gray-300 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <FiChevronLeft className="text-xl sm:text-lg" />
        </button>

        <div className="flex items-center gap-1 sm:gap-2 text-gray-300 text-sm">
          <form onSubmit={handlePageSubmit}>
            <input
              type="number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              placeholder={currentPage}
              min={1}
              max={totalPages}
              className="w-12 sm:w-14 px-1 sm:px-2 py-1 bg-gray-700 border border-gray-600 rounded text-center text-white text-sm"
            />
          </form>
          <span>/ {totalPages}</span>
        </div>

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="p-2 sm:p-1.5 text-gray-300 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <FiChevronRight className="text-xl sm:text-lg" />
        </button>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
        <button
          onClick={() => onZoomChange(Math.max(0.5, zoom - 0.25))}
          className="p-2 sm:p-1.5 text-gray-300 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <FiZoomOut className="text-lg" />
        </button>
        <span className="text-gray-300 text-xs w-10 text-center hidden sm:inline">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => onZoomChange(Math.min(2, zoom + 0.25))}
          className="p-2 sm:p-1.5 text-gray-300 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <FiZoomIn className="text-lg" />
        </button>
        {extraButtons}
      </div>
    </div>
  );
};

export default ReaderControls;
