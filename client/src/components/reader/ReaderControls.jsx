import { useState } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiZoomIn,
  FiZoomOut,
  FiArrowLeft,
  FiMaximize2,
  FiMinimize2,
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

const ReaderControls = ({
  currentPage,
  totalPages,
  zoom,
  onPageChange,
  onZoomChange,
  onToggleFullscreen,
  isFullscreen = false,
  isRtl = false,
  extraButtons,
  bookTitle,
  bookAuthor,
}) => {
  const [pageInput, setPageInput] = useState('');
  const [showTools, setShowTools] = useState(false);
  const navigate = useNavigate();

  const progress = totalPages > 0 ? Math.round((currentPage / totalPages) * 100) : 0;

  const handlePageSubmit = (e) => {
    e.preventDefault();
    const num = parseInt(pageInput);
    if (num >= 1 && num <= totalPages) {
      onPageChange(num);
      setPageInput('');
    }
  };

  return (
    <div className="w-full sticky top-0 z-30" role="toolbar" aria-label="Reader controls">
      {/* Main header */}
      <div
        className="border-b border-indigo-400/10"
        style={{ background: 'linear-gradient(180deg, #0f172a 0%, #101c36 100%)' }}
      >
        <div className="px-3 sm:px-4 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-3">

          {/* Left: Back + Book Info */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              onClick={() => navigate(-1)}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.07] active:scale-95 transition-all shrink-0"
              aria-label="Go back"
            >
              <FiArrowLeft className="text-lg" />
            </button>

            {bookTitle && (
              <div className="min-w-0 hidden sm:block">
                <p className="text-slate-100 text-sm font-semibold truncate leading-tight tracking-tight">{bookTitle}</p>
                {bookAuthor && (
                  <p className="text-indigo-300/50 text-[10px] truncate leading-tight mt-0.5">{bookAuthor}</p>
                )}
              </div>
            )}
          </div>

          {/* Center: Page Navigation */}
          <div className={`flex items-center gap-0.5 ${isRtl ? 'flex-row-reverse' : ''}`}>
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.07] disabled:opacity-20 disabled:hover:bg-transparent active:scale-95 transition-all"
              title="Previous page"
            >
              {isRtl ? <FiChevronRight className="text-lg" /> : <FiChevronLeft className="text-lg" />}
            </button>

            <form onSubmit={handlePageSubmit} className="flex items-center">
              <div className="flex items-center bg-slate-800/60 border border-slate-700/50 rounded-lg px-1.5 gap-0.5">
                <input
                  type="number"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  placeholder={String(currentPage)}
                  min={1}
                  max={totalPages}
                  className="w-9 sm:w-11 py-1.5 bg-transparent text-center text-slate-100 text-xs sm:text-sm font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none placeholder:text-slate-100"
                />
                <span className="text-slate-600 text-xs">/</span>
                <span className="text-slate-400 text-xs sm:text-sm w-9 sm:w-11 text-center py-1.5 tabular-nums">{totalPages}</span>
              </div>
            </form>

            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.07] disabled:opacity-20 disabled:hover:bg-transparent active:scale-95 transition-all"
              title="Next page"
            >
              {isRtl ? <FiChevronLeft className="text-lg" /> : <FiChevronRight className="text-lg" />}
            </button>
          </div>

          {/* Right: Zoom + Fullscreen + Tools Toggle */}
          <div className="flex items-center gap-1 shrink-0 flex-1 justify-end">
            {/* Zoom — desktop */}
            <div className="hidden sm:flex items-center bg-slate-800/60 rounded-lg border border-slate-700/50">
              <button
                onClick={() => onZoomChange(Math.max(0.5, zoom - 0.25))}
                className="p-1.5 text-slate-400 hover:text-white transition-colors"
                aria-label="Zoom out"
              >
                <FiZoomOut className="text-sm" />
              </button>
              <span className="text-slate-500 text-[10px] w-8 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
              <button
                onClick={() => onZoomChange(Math.min(2, zoom + 0.25))}
                className="p-1.5 text-slate-400 hover:text-white transition-colors"
                aria-label="Zoom in"
              >
                <FiZoomIn className="text-sm" />
              </button>
            </div>

            {/* Fullscreen */}
            <button
              onClick={onToggleFullscreen}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.07] active:scale-95 transition-all flex items-center justify-center"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <FiMinimize2 className="text-sm" /> : <FiMaximize2 className="text-sm" />}
            </button>

            {/* Tools toggle */}
            <button
              onClick={() => setShowTools(!showTools)}
              className={`relative p-2 rounded-xl active:scale-95 transition-all ${
                showTools
                  ? 'text-indigo-300 bg-indigo-500/15 shadow-[0_0_16px_rgba(99,102,241,0.12)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.07]'
              }`}
              aria-label="Toggle tools"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" className="sm:w-5 sm:h-5">
                <rect x="2" y="3" width="4" height="4" rx="1.2" fill="currentColor" opacity={showTools ? 1 : 0.5} />
                <rect x="7" y="3" width="4" height="4" rx="1.2" fill="currentColor" opacity={showTools ? 1 : 0.7} />
                <rect x="12" y="3" width="4" height="4" rx="1.2" fill="currentColor" opacity={showTools ? 1 : 0.4} />
                <rect x="2" y="11" width="4" height="4" rx="1.2" fill="currentColor" opacity={showTools ? 1 : 0.4} />
                <rect x="7" y="11" width="4" height="4" rx="1.2" fill="currentColor" opacity={showTools ? 1 : 0.5} />
                <rect x="12" y="11" width="4" height="4" rx="1.2" fill="currentColor" opacity={showTools ? 1 : 0.7} />
              </svg>
            </button>
          </div>
        </div>

        {/* Progress bar — thin gradient line */}
        <div className="h-[2px] bg-slate-800/80 relative overflow-hidden">
          <div
            className="h-full transition-all duration-500 ease-out rounded-r-full"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #6366f1 0%, #a855f7 50%, #ec4899 100%)',
            }}
          />
          {/* Glow dot at the tip */}
          {progress > 2 && (
            <div
              className="absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full transition-all duration-500"
              style={{
                left: `calc(${progress}% - 3px)`,
                background: '#ec4899',
                boxShadow: '0 0 6px 2px rgba(236,72,153,0.5)',
              }}
            />
          )}
        </div>
      </div>

      {/* Tools panel — slide down */}
      <div
        className={`overflow-hidden transition-all duration-300 ease-out ${
          showTools ? 'max-h-[120px] opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div
          className="border-b border-indigo-400/10 px-3 sm:px-4 py-2"
          style={{ background: 'linear-gradient(180deg, #101c36 0%, #0c1425 100%)' }}
        >
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
            {/* Mobile zoom */}
            <div className="flex sm:hidden items-center gap-0.5 mr-2 pr-2 border-r border-slate-700/50">
              <button
                onClick={() => onZoomChange(Math.max(0.5, zoom - 0.25))}
                className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.07] transition-all"
                aria-label="Zoom out"
              >
                <FiZoomOut className="text-sm" />
              </button>
              <span className="text-slate-500 text-[10px] w-7 text-center">{Math.round(zoom * 100)}%</span>
              <button
                onClick={() => onZoomChange(Math.min(2, zoom + 0.25))}
                className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.07] transition-all"
                aria-label="Zoom in"
              >
                <FiZoomIn className="text-sm" />
              </button>
              <button
                onClick={onToggleFullscreen}
                className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.07] transition-all"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? <FiMinimize2 className="text-sm" /> : <FiMaximize2 className="text-sm" />}
              </button>
            </div>

            {/* Extra tool buttons from PdfReader */}
            {extraButtons}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReaderControls;
