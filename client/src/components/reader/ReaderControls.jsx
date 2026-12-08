import { useState } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiChevronDown,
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
  primaryActions = [],
  secondaryActions = [],
  secondaryContent = null,
  bookTitle,
  bookAuthor,
  readerTheme = 'light',
  chapters = [],
  onChapterJump,
}) => {
  const [pageInput, setPageInput] = useState('');
  const [pageError, setPageError] = useState('');
  const [showTools, setShowTools] = useState(false);
  const navigate = useNavigate();

  const progress = totalPages > 0 ? Math.round((currentPage / totalPages) * 100) : 0;
  const actionToneClass = {
    light: {
      indigo: 'text-indigo-700 bg-indigo-500/15',
      purple: 'text-purple-700 bg-purple-500/15',
      cyan: 'text-cyan-700 bg-cyan-500/15',
      green: 'text-emerald-700 bg-emerald-500/15',
      yellow: 'text-amber-700 bg-amber-500/15',
      orange: 'text-orange-700 bg-orange-500/15',
    },
    dark: {
      indigo: 'text-indigo-300 bg-indigo-500/15',
      purple: 'text-purple-300 bg-purple-500/15',
      cyan: 'text-cyan-300 bg-cyan-500/15',
      green: 'text-emerald-300 bg-emerald-500/15',
      yellow: 'text-yellow-300 bg-yellow-500/15',
      orange: 'text-orange-300 bg-orange-500/15',
    },
  };
  const themeHeaderClass = {
    light: 'bg-white/95 border-slate-300/80 pt-[env(safe-area-inset-top)]',
    dark: 'bg-slate-900/95 border-indigo-400/10 pt-[env(safe-area-inset-top)]',
    sepia: 'bg-amber-100/95 border-amber-300/70 pt-[env(safe-area-inset-top)]',
    cream: 'bg-orange-100/95 border-orange-300/70 pt-[env(safe-area-inset-top)]',
    forest: 'bg-emerald-950/95 border-emerald-400/20 pt-[env(safe-area-inset-top)]',
  };
  const themeToolsClass = {
    light: 'bg-white/90 border-slate-300/80',
    dark: 'bg-slate-900/90 border-indigo-400/10',
    sepia: 'bg-amber-100/90 border-amber-300/70',
    cream: 'bg-orange-100/90 border-orange-300/70',
    forest: 'bg-emerald-950/90 border-emerald-400/20',
  };
  const themeUiClass = {
    light: {
      primaryText: 'text-slate-900',
      secondaryText: 'text-slate-600',
      iconText: 'text-slate-600',
      iconHoverText: 'hover:text-slate-900',
      iconHoverBg: 'hover:bg-slate-900/10',
      mutedText: 'text-slate-500',
      controlBg: 'bg-white/90',
      controlBorder: 'border-slate-300/80',
      divider: 'border-slate-300/90',
      placeholder: 'placeholder:text-slate-500',
      toolsActive: 'text-indigo-700 bg-indigo-500/15 shadow-[0_0_16px_rgba(79,70,229,0.16)]',
      toolsInactive: 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/10',
      progressTrack: 'bg-slate-300/70',
    },
    sepia: {
      primaryText: 'text-amber-950',
      secondaryText: 'text-amber-800',
      iconText: 'text-amber-800',
      iconHoverText: 'hover:text-amber-950',
      iconHoverBg: 'hover:bg-amber-900/10',
      mutedText: 'text-amber-700',
      controlBg: 'bg-amber-50/90',
      controlBorder: 'border-amber-300/80',
      divider: 'border-amber-300/90',
      placeholder: 'placeholder:text-amber-700',
      toolsActive: 'text-indigo-700 bg-indigo-500/15 shadow-[0_0_16px_rgba(79,70,229,0.16)]',
      toolsInactive: 'text-amber-800 hover:text-amber-950 hover:bg-amber-900/10',
      progressTrack: 'bg-amber-300/70',
    },
    cream: {
      primaryText: 'text-orange-950',
      secondaryText: 'text-orange-800',
      iconText: 'text-orange-800',
      iconHoverText: 'hover:text-orange-950',
      iconHoverBg: 'hover:bg-orange-900/10',
      mutedText: 'text-orange-700',
      controlBg: 'bg-orange-50/90',
      controlBorder: 'border-orange-300/80',
      divider: 'border-orange-300/90',
      placeholder: 'placeholder:text-orange-700',
      toolsActive: 'text-indigo-700 bg-indigo-500/15 shadow-[0_0_16px_rgba(79,70,229,0.16)]',
      toolsInactive: 'text-orange-800 hover:text-orange-950 hover:bg-orange-900/10',
      progressTrack: 'bg-orange-300/70',
    },
    dark: {
      primaryText: 'text-slate-100',
      secondaryText: 'text-indigo-300/70',
      iconText: 'text-slate-400',
      iconHoverText: 'hover:text-white',
      iconHoverBg: 'hover:bg-white/[0.07]',
      mutedText: 'text-slate-500',
      controlBg: 'bg-slate-800/60',
      controlBorder: 'border-slate-700/50',
      divider: 'border-slate-700/60',
      placeholder: 'placeholder:text-slate-400',
      toolsActive: 'text-indigo-300 bg-indigo-500/15 shadow-[0_0_16px_rgba(99,102,241,0.12)]',
      toolsInactive: 'text-slate-400 hover:text-white hover:bg-white/[0.07]',
      progressTrack: 'bg-slate-800/80',
    },
    forest: {
      primaryText: 'text-emerald-100',
      secondaryText: 'text-emerald-300/70',
      iconText: 'text-emerald-300/80',
      iconHoverText: 'hover:text-emerald-100',
      iconHoverBg: 'hover:bg-emerald-200/10',
      mutedText: 'text-emerald-300/70',
      controlBg: 'bg-emerald-900/40',
      controlBorder: 'border-emerald-400/30',
      divider: 'border-emerald-400/25',
      placeholder: 'placeholder:text-emerald-300/70',
      toolsActive: 'text-emerald-100 bg-emerald-500/20 shadow-[0_0_16px_rgba(52,211,153,0.2)]',
      toolsInactive: 'text-emerald-300/80 hover:text-emerald-100 hover:bg-emerald-200/10',
      progressTrack: 'bg-emerald-900/80',
    },
  };
  const ui = themeUiClass[readerTheme] || themeUiClass.light;
  const toneSet = ['light', 'sepia', 'cream'].includes(readerTheme)
    ? actionToneClass.light
    : actionToneClass.dark;

  const handlePageSubmit = (e) => {
    e.preventDefault();
    const num = parseInt(pageInput, 10);
    if (!Number.isFinite(num) || num < 1 || num > totalPages) {
      setPageError(`Enter a page from 1 to ${totalPages}`);
      return;
    }
    setPageError('');
    onPageChange(num);
    setPageInput('');
  };

  const renderActionButton = (action, { showLabel = true, compact = false } = {}) => {
    const Icon = action.icon;
    if (!Icon) return null;
    return (
      <button
        type="button"
        key={action.id || action.label}
        onClick={action.onClick}
        className={`flex items-center gap-1.5 px-2.5 py-2 text-xs sm:text-sm rounded-lg transition-colors min-h-[36px] ${
          action.active
            ? `${toneSet[action.tone] || toneSet.indigo} shadow-[0_0_10px_rgba(99,102,241,0.15)]`
            : `${ui.iconText} ${ui.iconHoverText} ${ui.iconHoverBg}`
        }`}
        title={action.label}
        aria-label={action.label}
        aria-pressed={typeof action.active === 'boolean' ? action.active : undefined}
      >
        <Icon className={compact ? 'text-sm' : 'text-base'} />
        {showLabel && <span className="font-medium leading-none hidden sm:inline">{action.label}</span>}
      </button>
    );
  };

  return (
    <div className="w-full sticky top-0 z-30" role="toolbar" aria-label="Reader controls">
      {/* Main header */}
      <div
        className={`border-b backdrop-blur-sm ${themeHeaderClass[readerTheme] || themeHeaderClass.dark}`}
      >
        <div className="px-3 sm:px-4 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-3">

          {/* Left: Back + Book Info */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className={`p-2 rounded-xl ${ui.iconText} ${ui.iconHoverText} ${ui.iconHoverBg} active:scale-95 transition-all shrink-0`}
              aria-label="Go back"
            >
              <FiArrowLeft className="text-lg" />
            </button>

            {bookTitle && (
              <div className="min-w-0">
                <p className={`${ui.primaryText} text-xs sm:text-sm font-semibold truncate leading-tight tracking-tight`}>{bookTitle}</p>
                {bookAuthor && (
                  <p className={`${ui.secondaryText} text-[10px] truncate leading-tight mt-0.5 hidden sm:block`}>{bookAuthor}</p>
                )}
              </div>
            )}
          </div>

          {/* Center: Page Navigation */}
          <div className={`flex items-center gap-0.5 ${isRtl ? 'flex-row-reverse' : ''}`}>
            {chapters.length > 0 && (
              <select
                aria-label="Chapters"
                defaultValue=""
                onChange={(e) => {
                  const page = parseInt(e.target.value, 10);
                  e.target.value = '';
                  if (page >= 1) onChapterJump?.(page);
                }}
                className={`max-w-[5.5rem] sm:max-w-[7.5rem] lg:max-w-[12rem] h-8 text-xs rounded-lg border ${ui.controlBorder} ${ui.controlBg} ${ui.primaryText} px-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
              >
                <option value="">Chapters</option>
                {chapters.map((chapter) => (
                  <option key={`${chapter.startPage}-${chapter.title}`} value={chapter.startPage}>
                    {chapter.title}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className={`p-2 rounded-xl ${ui.iconText} ${ui.iconHoverText} ${ui.iconHoverBg} disabled:opacity-20 disabled:hover:bg-transparent active:scale-95 transition-all`}
              title="Previous page"
              aria-label="Go to previous page"
            >
              {isRtl ? <FiChevronRight className="text-lg" /> : <FiChevronLeft className="text-lg" />}
            </button>

            <form noValidate onSubmit={handlePageSubmit} className="flex flex-col items-center">
              <div className={`flex items-center ${ui.controlBg} border ${ui.controlBorder} rounded-lg px-1.5 gap-0.5`}>
                <input
                  type="number"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  placeholder={String(currentPage)}
                  min={1}
                  max={totalPages}
                  aria-label="Jump to page number"
                  className={`w-9 sm:w-11 py-0 h-8 !min-h-0 bg-transparent text-center ${ui.primaryText} text-xs sm:text-sm font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${ui.placeholder}`}
                />
                <span className={`${ui.mutedText} text-xs`}>/</span>
                <span className={`${ui.secondaryText} text-xs sm:text-sm w-9 sm:w-11 text-center py-1.5 tabular-nums`}>{totalPages}</span>
              </div>
              {pageError && (
                <p role="alert" className="mt-0.5 max-w-[9rem] text-center text-[11px] leading-tight font-medium text-red-800 bg-white/95 px-1 rounded">
                  {pageError}
                </p>
              )}
            </form>

            <button
              type="button"
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className={`p-2 rounded-xl ${ui.iconText} ${ui.iconHoverText} ${ui.iconHoverBg} disabled:opacity-20 disabled:hover:bg-transparent active:scale-95 transition-all`}
              title="Next page"
              aria-label="Go to next page"
            >
              {isRtl ? <FiChevronLeft className="text-lg" /> : <FiChevronRight className="text-lg" />}
            </button>
          </div>

          {/* Right: Zoom + Fullscreen + Tools Toggle */}
          <div className="flex items-center gap-1 shrink-0 flex-1 justify-end">
            <div className={`hidden lg:flex items-center gap-0.5 mr-1 border-r ${ui.divider} pr-2`}>
              {primaryActions.map((action) => renderActionButton(action, { showLabel: true, compact: true }))}
            </div>

            {/* Zoom — desktop */}
            <div className={`hidden sm:flex items-center ${ui.controlBg} rounded-lg border ${ui.controlBorder}`}>
              <button
                type="button"
                onClick={() => onZoomChange(Math.max(0.5, zoom - 0.25))}
                className={`p-1.5 ${ui.iconText} ${ui.iconHoverText} transition-colors`}
                aria-label="Zoom out"
              >
                <FiZoomOut className="text-sm" />
              </button>
              <span className={`${ui.mutedText} text-[10px] w-8 text-center tabular-nums`}>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => onZoomChange(Math.min(2, zoom + 0.25))}
                className={`p-1.5 ${ui.iconText} ${ui.iconHoverText} transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
                aria-label="Zoom in"
              >
                <FiZoomIn className="text-sm" />
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(1)}
                className={`px-1.5 text-[10px] font-semibold ${ui.iconText} ${ui.iconHoverText} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
                aria-label="Fit width"
              >
                Fit
              </button>
            </div>

            {/* Fullscreen */}
            <button
              type="button"
              onClick={onToggleFullscreen}
              className={`p-2 rounded-xl ${ui.iconText} ${ui.iconHoverText} ${ui.iconHoverBg} active:scale-95 transition-all flex items-center justify-center`}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              aria-pressed={isFullscreen}
            >
              {isFullscreen ? <FiMinimize2 className="text-sm" /> : <FiMaximize2 className="text-sm" />}
            </button>

            {/* Tools toggle */}
            <button
              type="button"
              onClick={() => setShowTools(!showTools)}
              className={`relative flex items-center gap-1.5 px-2.5 py-2 rounded-xl active:scale-95 transition-all ${
                showTools
                  ? ui.toolsActive
                  : ui.toolsInactive
              }`}
              aria-label="Toggle tools"
              aria-expanded={showTools}
              aria-controls="reader-tools-panel"
            >
              <span className="text-xs font-medium">Tools</span>
              <FiChevronDown
                className={`text-sm transition-transform ${showTools ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Quick actions row — hidden on mobile in favor of bottom navigation */}
        {primaryActions.length > 0 && (
          <div className="px-3 sm:px-4 pb-2 hidden md:block lg:hidden">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
              {primaryActions.map((action) => renderActionButton(action))}
            </div>
          </div>
        )}

        {/* Progress bar — thin gradient line */}
        <div
          className={`h-[2px] ${ui.progressTrack} relative overflow-hidden`}
          role="progressbar"
          aria-label="Reading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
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
        id="reader-tools-panel"
        className={`overflow-hidden transition-all duration-300 ease-out ${
          showTools ? 'max-h-[120px] opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div
          className={`border-b px-3 sm:px-4 py-2 backdrop-blur-sm ${themeToolsClass[readerTheme] || themeToolsClass.dark}`}
        >
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
            {/* Mobile zoom */}
            <div className={`flex sm:hidden items-center gap-0.5 mr-2 pr-2 border-r ${ui.divider}`}>
              <button
                type="button"
                onClick={() => onZoomChange(Math.max(0.5, zoom - 0.25))}
                className={`p-2 ${ui.iconText} ${ui.iconHoverText} rounded-lg ${ui.iconHoverBg} transition-all`}
                aria-label="Zoom out"
              >
                <FiZoomOut className="text-sm" />
              </button>
              <span className={`${ui.mutedText} text-[10px] w-7 text-center`}>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => onZoomChange(Math.min(2, zoom + 0.25))}
                className={`p-2 ${ui.iconText} ${ui.iconHoverText} rounded-lg ${ui.iconHoverBg} transition-all`}
                aria-label="Zoom in"
              >
                <FiZoomIn className="text-sm" />
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(1)}
                className={`px-1.5 text-[10px] font-semibold ${ui.iconText}`}
                aria-label="Fit width"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className={`p-2 ${ui.iconText} ${ui.iconHoverText} rounded-lg ${ui.iconHoverBg} transition-all`}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                aria-pressed={isFullscreen}
              >
                {isFullscreen ? <FiMinimize2 className="text-sm" /> : <FiMaximize2 className="text-sm" />}
              </button>
            </div>

            {secondaryActions.length > 0 && (
              <div className="flex items-center gap-1">
                {secondaryActions.map((action) => renderActionButton(action, { compact: true }))}
              </div>
            )}
            {secondaryContent}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReaderControls;
