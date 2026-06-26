import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { getPageImage, searchInsideBook } from '../../api/readerApi';
import { saveProgress } from '../../api/progressApi';
import { startSession, endSession, sendHeartbeat } from '../../api/analyticsApi';
import { useAuth } from '../../context/AuthContext';
import { useReaderPreferences } from '../../context/ReaderPreferencesContext';
import { attachSecurityListeners, detachSecurityListeners } from '../../utils/disableCopyPrint';
import ReaderControls from './ReaderControls';
import StudySidebar from './StudySidebar';
import HighlightOverlay from './HighlightOverlay';
import AiPanel from './AiPanel';
import ThemeSettingsPanel from './ThemeSettingsPanel';
import ReadingEstimator from './ReadingEstimator';
import DictionaryPanel from './DictionaryPanel';
import OfflineDownloadButton from './OfflineDownloadButton';
import TtsControls from './TtsControls';
import TextFollowPanel from './TextFollowPanel';
import ReaderSearchPanel from './ReaderSearchPanel';
import Loader from '../common/Loader';
import useReadingSpeed from '../../hooks/useReadingSpeed';
import useTts from '../../hooks/useTts';
import offlineManager from '../../utils/offlineManager';
import { getClampedReaderDpr } from '../../utils/readerDpr';
import { useOffline } from '../../context/OfflineContext';
import { FiBookmark, FiEdit3, FiCpu, FiSettings, FiBook, FiVolume2, FiSearch } from 'react-icons/fi';

const PdfReader = ({ bookId, readerInfo, initialPage = 1, onPurchaseRequired }) => {
  /** Page bitmap: `<img>` so the compositor scales one PNG (avoids canvas copy + extra blur). */
  const pageImgRef = useRef(null);
  const pageBlobUrlRef = useRef(null);
  const readerRootRef = useRef(null);
  const containerRef = useRef(null);
  const controlsHideTimerRef = useRef(null);
  const hadNativeFullscreenRef = useRef(false);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [highlightMode, setHighlightMode] = useState(false);
  const [highlightColor, setHighlightColor] = useState('yellow');
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [ttsOpen, setTtsOpen] = useState(false);
  const [textFollowOpen, setTextFollowOpen] = useState(false);
  const [isImmersive, setIsImmersive] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [showImmersiveControls, setShowImmersiveControls] = useState(true);
  const [readerDpr, setReaderDpr] = useState(() => getClampedReaderDpr());
  const { prefs, getCanvasFilter, themeBackground, fontSizeZoom, fontFamilyClass } = useReaderPreferences();
  const tts = useTts();
  const { isOnline } = useOffline();
  const pageCache = useRef(new Map());
  /** Bumps on each loadPage start so overlapping async (e.g. React Strict Mode double effects) cannot revoke the active blob mid-decode. */
  const pageLoadGenRef = useRef(0);
  const prevReaderDprRef = useRef(null);
  const progressTimer = useRef(null);
  const sessionId = useRef(null);
  const heartbeatInterval = useRef(null);
  const pagesViewed = useRef(new Set());
  const currentPageRef = useRef(initialPage);
  const { isAuthenticated } = useAuth();

  const { totalPages, accessiblePages, hasFullAccess, textDirection } = readerInfo;
  const isRtl = textDirection === 'rtl';
  const { getEstimate, recordPageView } = useReadingSpeed(bookId, isAuthenticated);

  const handleSearch = useCallback(async (query) => {
    const q = String(query || '').trim();
    if (!q) return [];
    const res = await searchInsideBook(bookId, q, 20);
    return res?.data?.data?.results || [];
  }, [bookId]);

  const readerZoomStyle = useMemo(() => {
    const z = zoom * fontSizeZoom;
    if (Math.abs(z - 1) < 0.001) return {};
    if (typeof CSS !== 'undefined' && CSS.supports?.('zoom', String(z))) {
      return { zoom: z, transformOrigin: 'top center' };
    }
    return { transform: `scale(${z})`, transformOrigin: 'top center' };
  }, [zoom, fontSizeZoom]);

  const anyPanelOpen = sidebarOpen || aiPanelOpen || settingsOpen || dictionaryOpen || searchOpen || ttsOpen || textFollowOpen;

  const revealImmersiveControls = useCallback(() => {
    if (!isImmersive) return;
    setShowImmersiveControls(true);
  }, [isImmersive]);

  const toggleImmersive = useCallback(async () => {
    if (isImmersive) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore fullscreen API errors and still leave immersive mode.
        }
      }
      setIsImmersive(false);
      setIsNativeFullscreen(false);
      setShowImmersiveControls(true);
      return;
    }

    setIsImmersive(true);
    setShowImmersiveControls(true);

    const target = readerRootRef.current;
    if (target && typeof target.requestFullscreen === 'function') {
      try {
        await target.requestFullscreen();
      } catch {
        // iOS Safari and some in-app browsers reject requestFullscreen.
      }
    }
  }, [isImmersive]);

  useEffect(() => () => {
    if (pageBlobUrlRef.current) {
      URL.revokeObjectURL(pageBlobUrlRef.current);
      pageBlobUrlRef.current = null;
    }
  }, []);

  // Attach security listeners on mount
  useEffect(() => {
    attachSecurityListeners();
    return () => detachSecurityListeners();
  }, []);

  // Reading session tracking
  useEffect(() => {
    if (!isAuthenticated) return;

    const initSession = async () => {
      try {
        const res = await startSession(bookId);
        sessionId.current = res.data.data.sessionId;

        // Heartbeat every 60s
        heartbeatInterval.current = setInterval(() => {
          if (sessionId.current) {
            sendHeartbeat(sessionId.current, currentPageRef.current).catch(() => { });
          }
        }, 60000);
      } catch { /* silent */ }
    };

    initSession();
    const sessionPagesViewed = pagesViewed.current;

    return () => {
      clearInterval(heartbeatInterval.current);
      const viewedPages = [...sessionPagesViewed];
      if (sessionId.current) {
        endSession(sessionId.current, viewedPages).catch(() => { });
      }
    };
  }, [bookId, isAuthenticated]);

  // Save progress with debounce
  const debouncedSaveProgress = useCallback(
    (pageNum) => {
      if (!isAuthenticated) return;
      clearTimeout(progressTimer.current);
      progressTimer.current = setTimeout(() => {
        saveProgress(bookId, pageNum).catch(() => { });
      }, 1000);
    },
    [bookId, isAuthenticated]
  );

  useEffect(() => {
    return () => clearTimeout(progressTimer.current);
  }, []);

  useEffect(() => {
    return () => {
      if (controlsHideTimerRef.current) clearTimeout(controlsHideTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const sync = () => setReaderDpr(getClampedReaderDpr());
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      const fullscreenNode = document.fullscreenElement;
      const root = readerRootRef.current;
      const active = Boolean(fullscreenNode && root && (fullscreenNode === root || root.contains(fullscreenNode)));
      setIsNativeFullscreen(active);

      if (!active && hadNativeFullscreenRef.current) {
        setIsImmersive(false);
        setShowImmersiveControls(true);
      }
      hadNativeFullscreenRef.current = active;
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!isImmersive || anyPanelOpen || !showImmersiveControls) return undefined;

    controlsHideTimerRef.current = setTimeout(() => {
      setShowImmersiveControls(false);
    }, 2200);

    return () => {
      if (controlsHideTimerRef.current) {
        clearTimeout(controlsHideTimerRef.current);
      }
    };
  }, [isImmersive, anyPanelOpen, showImmersiveControls, currentPage]);

  useEffect(() => {
    if (!isImmersive) return undefined;

    const onActivity = () => setShowImmersiveControls(true);
    window.addEventListener('mousemove', onActivity);
    window.addEventListener('keydown', onActivity);
    window.addEventListener('touchstart', onActivity, { passive: true });

    return () => {
      window.removeEventListener('mousemove', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('touchstart', onActivity);
    };
  }, [isImmersive]);

  // Load and render page
  const loadPage = useCallback(
    async (pageNum) => {
      if (!totalPages || totalPages < 1) {
        setError('This book has no pages. The PDF may be invalid or processing failed—try re-uploading.');
        return;
      }
      if (pageNum < 1 || pageNum > totalPages) return;

      if (!hasFullAccess && pageNum > accessiblePages) {
        onPurchaseRequired?.();
        return;
      }

      const myGen = ++pageLoadGenRef.current;
      setLoading(true);
      setError(null);

      const dpr = readerDpr;
      const cacheKey = `${bookId}:${pageNum}:${dpr}`;

      try {
        let blob;
        if (pageCache.current.has(cacheKey)) {
          blob = pageCache.current.get(cacheKey);
        } else {
          // Try offline cache first, then network
          const cachedBlob = await offlineManager.getCachedPage(bookId, pageNum, dpr).catch(() => null);
          if (myGen !== pageLoadGenRef.current) return;
          if (cachedBlob) {
            blob = cachedBlob;
          } else {
            const res = await getPageImage(bookId, pageNum, dpr);
            blob = res.data;
          }
          if (myGen !== pageLoadGenRef.current) return;
          pageCache.current.set(cacheKey, blob);
        }

        if (myGen !== pageLoadGenRef.current) return;

        let el = pageImgRef.current;
        if (!el) {
          await new Promise((r) => requestAnimationFrame(r));
          if (myGen !== pageLoadGenRef.current) return;
          el = pageImgRef.current;
        }
        if (!el) throw new Error('Reader page surface not ready');

        if (pageBlobUrlRef.current) {
          URL.revokeObjectURL(pageBlobUrlRef.current);
          pageBlobUrlRef.current = null;
        }
        const url = URL.createObjectURL(blob);
        pageBlobUrlRef.current = url;
        try {
          if (typeof el.decode === 'function') {
            el.src = url;
            await el.decode();
          } else {
            await new Promise((resolve, reject) => {
              let finished = false;
              const finishOk = () => {
                if (finished) return;
                finished = true;
                el.onload = null;
                el.onerror = null;
                resolve();
              };
              const finishErr = () => {
                if (finished) return;
                finished = true;
                el.onload = null;
                el.onerror = null;
                reject(new Error('Failed to decode page image'));
              };
              el.onload = finishOk;
              el.onerror = finishErr;
              el.src = url;
              if (el.complete) {
                if (el.naturalWidth > 0) finishOk();
                else finishErr();
              }
            });
          }
        } catch (e) {
          URL.revokeObjectURL(url);
          if (myGen === pageLoadGenRef.current) pageBlobUrlRef.current = null;
          throw e;
        }

        if (myGen !== pageLoadGenRef.current) return;

        setCurrentPage(pageNum);
        currentPageRef.current = pageNum;
        pagesViewed.current.add(pageNum);
        debouncedSaveProgress(pageNum);
        recordPageView(pageNum);

        const nextKey = `${bookId}:${pageNum + 1}:${dpr}`;
        if (pageNum < accessiblePages && !pageCache.current.has(nextKey)) {
          getPageImage(bookId, pageNum + 1, dpr)
            .then((res) => {
              if (myGen === pageLoadGenRef.current) pageCache.current.set(nextKey, res.data);
            })
            .catch(() => { });
        }
      } catch (err) {
        if (myGen !== pageLoadGenRef.current) return;
        if (err.response?.status === 403) {
          onPurchaseRequired?.();
        } else {
          setError(err?.message === 'Failed to decode page image' ? 'Failed to render page' : 'Failed to load page');
        }
      } finally {
        if (myGen === pageLoadGenRef.current) setLoading(false);
      }
    },
    [
      bookId,
      totalPages,
      accessiblePages,
      hasFullAccess,
      onPurchaseRequired,
      debouncedSaveProgress,
      readerDpr,
      recordPageView,
    ]
  );

  useLayoutEffect(() => {
    pageCache.current.clear();
    loadPage(initialPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bookId/initialPage only; readerDpr handled below
  }, [bookId, initialPage]);

  useEffect(() => {
    if (prevReaderDprRef.current === null) {
      prevReaderDprRef.current = readerDpr;
      return;
    }
    if (prevReaderDprRef.current === readerDpr) return;
    prevReaderDprRef.current = readerDpr;
    pageCache.current.clear();
    loadPage(currentPage);
  }, [readerDpr, loadPage, currentPage]);

  // Keyboard navigation (flipped for RTL)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === nextKey || e.key === 'ArrowDown') {
        e.preventDefault();
        loadPage(currentPage + 1);
      } else if (e.key === prevKey || e.key === 'ArrowUp') {
        e.preventDefault();
        loadPage(currentPage - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPage, loadPage, isRtl]);

  // Touch swipe (disabled when highlight mode is active)
  const touchStart = useRef({ x: 0, y: 0 });
  const handleTouchStart = (e) => {
    if (highlightMode) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const handleTouchEnd = (e) => {
    if (highlightMode) return;
    const deltaX = e.changedTouches[0].clientX - touchStart.current.x;
    const deltaY = e.changedTouches[0].clientY - touchStart.current.y;
    if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
      // For RTL: swipe left = prev page, swipe right = next page (opposite of LTR)
      const swipeLeft = deltaX < 0;
      if (isRtl ? !swipeLeft : swipeLeft) loadPage(currentPage + 1);
      else loadPage(currentPage - 1);
    }
  };

  const handleReaderSurfaceClick = (e) => {
    if (!isImmersive) return;
    if (e.target.closest('button, input, textarea, select, a, [role="dialog"]')) return;
    setShowImmersiveControls((prev) => !prev);
  };

  const primaryActions = useMemo(() => {
    if (!isAuthenticated) return [];
    return [
      {
        id: 'search',
        icon: FiSearch,
        active: searchOpen,
        label: 'Search',
        tone: 'cyan',
        onClick: () => {
          setSearchOpen(!searchOpen);
          setSidebarOpen(false);
          setAiPanelOpen(false);
        },
      },
      {
        id: 'ai',
        icon: FiCpu,
        active: aiPanelOpen,
        label: isOnline ? 'Chat' : 'Chat (offline)',
        tone: 'purple',
        disabled: !isOnline,
        onClick: () => {
          if (!isOnline) return;
          setAiPanelOpen(!aiPanelOpen);
          setSidebarOpen(false);
        },
      },
      {
        id: 'notes',
        icon: FiBookmark,
        active: sidebarOpen,
        label: 'Notes',
        tone: 'indigo',
        onClick: () => {
          setSidebarOpen(!sidebarOpen);
          setAiPanelOpen(false);
        },
      },
      {
        id: 'settings',
        icon: FiSettings,
        active: settingsOpen,
        label: 'Settings',
        tone: 'indigo',
        onClick: () => {
          setSettingsOpen(!settingsOpen);
          setSidebarOpen(false);
          setAiPanelOpen(false);
        },
      },
    ];
  }, [aiPanelOpen, isAuthenticated, searchOpen, settingsOpen, sidebarOpen]);

  const secondaryActions = useMemo(() => {
    if (!isAuthenticated) return [];
    return [
      {
        id: 'highlight',
        icon: FiEdit3,
        active: highlightMode,
        label: 'Highlight',
        tone: 'yellow',
        onClick: () => setHighlightMode(!highlightMode),
      },
      {
        id: 'dictionary',
        icon: FiBook,
        active: dictionaryOpen,
        label: 'Dictionary',
        tone: 'green',
        onClick: () => {
          setDictionaryOpen(!dictionaryOpen);
          setSidebarOpen(false);
          setAiPanelOpen(false);
        },
      },
      {
        id: 'tts',
        icon: FiVolume2,
        active: ttsOpen,
        label: 'TTS',
        tone: 'green',
        onClick: () => {
          setTtsOpen(!ttsOpen);
          setTextFollowOpen(!ttsOpen);
        },
      },
    ];
  }, [dictionaryOpen, highlightMode, isAuthenticated, ttsOpen]);

  const secondaryContent = useMemo(() => {
    if (!isAuthenticated) return null;
    return (
      <>
        <OfflineDownloadButton bookId={bookId} />
        {highlightMode && (
          <div className="flex items-center gap-1 ml-1 pl-2 border-l border-gray-700">
            {['yellow', 'green', 'blue', 'pink', 'orange'].map((c) => (
              <button
                key={c}
                onClick={() => setHighlightColor(c)}
                className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 transition-transform ${highlightColor === c ? 'border-white scale-110' : 'border-transparent'
                  }`}
                style={{
                  backgroundColor:
                    c === 'yellow'
                      ? '#facc15'
                      : c === 'green'
                        ? '#4ade80'
                        : c === 'blue'
                          ? '#60a5fa'
                          : c === 'pink'
                            ? '#f472b6'
                            : '#fb923c',
                }}
                title={c}
              />
            ))}
          </div>
        )}
      </>
    );
  }, [bookId, highlightColor, highlightMode, isAuthenticated]);

  const mobileNavItems = useMemo(() => {
    return [
      {
        id: 'search',
        icon: FiSearch,
        label: 'Search',
        active: searchOpen,
        onClick: () => {
          setSearchOpen(!searchOpen);
          setSidebarOpen(false);
          setAiPanelOpen(false);
          setTtsOpen(false);
          setSettingsOpen(false);
        }
      },
      {
        id: 'ai',
        icon: FiCpu,
        label: 'AI Summary',
        active: aiPanelOpen,
        disabled: !isOnline,
        onClick: () => {
          if (!isOnline) return;
          setAiPanelOpen(!aiPanelOpen);
          setSidebarOpen(false);
          setSearchOpen(false);
          setTtsOpen(false);
          setSettingsOpen(false);
        }
      },
      {
        id: 'notes',
        icon: FiBookmark,
        label: 'Notes',
        active: sidebarOpen,
        onClick: () => {
          setSidebarOpen(!sidebarOpen);
          setAiPanelOpen(false);
          setSearchOpen(false);
          setTtsOpen(false);
          setSettingsOpen(false);
        }
      },
      {
        id: 'tts',
        icon: FiVolume2,
        label: 'Speak',
        active: ttsOpen,
        onClick: () => {
          setTtsOpen(!ttsOpen);
          setTextFollowOpen(!ttsOpen);
          setSidebarOpen(false);
          setAiPanelOpen(false);
          setSearchOpen(false);
          setSettingsOpen(false);
        }
      },
      {
        id: 'settings',
        icon: FiSettings,
        label: 'Settings',
        active: settingsOpen,
        onClick: () => {
          setSettingsOpen(!settingsOpen);
          setSidebarOpen(false);
          setAiPanelOpen(false);
          setSearchOpen(false);
          setTtsOpen(false);
        }
      }
    ];
  }, [searchOpen, aiPanelOpen, isOnline, sidebarOpen, ttsOpen, settingsOpen]);

  return (
    <div
      ref={readerRootRef}
      className={`reader-container flex flex-col items-center ${isImmersive ? 'fixed inset-0 z-40 h-[100dvh] overflow-hidden' : 'min-h-screen'
        } ${themeBackground} ${fontFamilyClass}`}
      role="application"
      aria-label="Book reader"
      data-native-fullscreen={isNativeFullscreen ? 'true' : 'false'}
    >
      {/* Screen reader page announcement */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        Page {currentPage} of {hasFullAccess ? totalPages : accessiblePages}
      </div>
      <div
        className={`w-full z-30 transition-all duration-300 ${isImmersive && !showImmersiveControls ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
      >
        <ReaderControls
          currentPage={currentPage}
          totalPages={hasFullAccess ? totalPages : accessiblePages}
          zoom={zoom}
          onPageChange={loadPage}
          onZoomChange={setZoom}
          onToggleFullscreen={toggleImmersive}
          isFullscreen={isImmersive}
          isRtl={isRtl}
          bookTitle={readerInfo?.title}
          bookAuthor={readerInfo?.author}
          readerTheme={prefs?.readerTheme}
          primaryActions={primaryActions}
          secondaryActions={secondaryActions}
          secondaryContent={secondaryContent}
        />
      </div>

      {isImmersive && !showImmersiveControls && (
        <button
          type="button"
          onClick={revealImmersiveControls}
          className="fixed top-[max(8px,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full text-[11px] text-slate-300 bg-black/45 backdrop-blur-sm"
          aria-label="Show reader controls"
        >
          Show controls
        </button>
      )}

      <div
        ref={containerRef}
        className={`relative flex-1 flex items-center justify-center w-full overflow-auto ${isImmersive ? 'pt-0 pb-[max(64px,calc(56px+env(safe-area-inset-bottom)))] min-h-0' : 'pt-1 pb-24 min-h-[40vh]'
          }`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={handleReaderSurfaceClick}
      >
        {loading && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/15 backdrop-blur-[1px]"
            aria-busy="true"
            aria-live="polite"
          >
            <div className="rounded-2xl bg-gray-900/90 px-8 py-6 shadow-xl border border-gray-700/80">
              <Loader className="min-h-0" />
            </div>
          </div>
        )}

        {error && (
          <div className="text-red-400 text-center py-12 relative z-[1]">
            <p className="text-sm">{error}</p>
            <button
              type="button"
              onClick={() => loadPage(currentPage)}
              className="mt-3 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm"
            >
              Retry
            </button>
          </div>
        )}

        <div
          className="relative z-[1] w-full max-w-3xl mx-auto px-1 sm:px-2 flex items-center justify-center"
          style={readerZoomStyle}
        >
          <div className="relative inline-flex items-center justify-center mx-auto shadow-xl sm:shadow-2xl border border-slate-300/60 dark:border-slate-800/40 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
            <img
              ref={pageImgRef}
              alt=""
              draggable={false}
              className={`max-w-full w-auto h-auto block mx-auto select-none transition-opacity duration-200 ${loading ? 'opacity-40' : 'opacity-100'}`}
              style={{
                filter: getCanvasFilter(),
                maxHeight: isImmersive
                  ? (showImmersiveControls ? 'calc(100dvh - 100px)' : 'calc(100dvh - 24px)')
                  : 'calc(100vh - 100px)',
                imageRendering: 'high-quality',
              }}
              aria-label={`Page ${currentPage} of ${hasFullAccess ? totalPages : accessiblePages}`}
              role="presentation"
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
            />
            {isAuthenticated && (
              <HighlightOverlay
                bookId={bookId}
                currentPage={currentPage}
                pageSurfaceRef={pageImgRef}
                isActive={highlightMode}
                selectedColor={highlightColor}
                onHighlightsChange={() => { }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Highlight mode indicator */}
      {highlightMode && (
        <div className="fixed bottom-14 left-1/2 -translate-x-1/2 bg-yellow-500/90 backdrop-blur-sm text-black px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium shadow-lg z-20">
          Highlight ON — Drag to highlight
        </div>
      )}

      {/* Study Sidebar */}
      {isAuthenticated && (
        <StudySidebar
          bookId={bookId}
          currentPage={currentPage}
          onPageJump={loadPage}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
      )}

      {/* Reader Search Panel */}
      {isAuthenticated && (
        <ReaderSearchPanel
          isOpen={searchOpen}
          onClose={() => setSearchOpen(false)}
          onSearch={handleSearch}
          onPageJump={loadPage}
        />
      )}

      {/* Dictionary Panel */}
      {isAuthenticated && (
        <DictionaryPanel
          bookId={bookId}
          isOpen={dictionaryOpen}
          onClose={() => setDictionaryOpen(false)}
        />
      )}

      {/* Theme Settings Panel */}
      <ThemeSettingsPanel
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      {/* AI Study Assistant */}
      {isAuthenticated && (
        <AiPanel
          bookId={bookId}
          currentPage={currentPage}
          isOpen={aiPanelOpen}
          onClose={() => setAiPanelOpen(false)}
        />
      )}

      {/* TTS Controls */}
      {isAuthenticated && (
        <TtsControls
          bookId={bookId}
          currentPage={currentPage}
          isOpen={ttsOpen}
          onClose={() => { setTtsOpen(false); setTextFollowOpen(false); }}
        />
      )}

      {/* Text Follow Panel (narration sync) */}
      {isAuthenticated && (
        <TextFollowPanel
          bookId={bookId}
          currentPage={currentPage}
          currentSentenceIndex={tts.currentSentenceIndex}
          isOpen={textFollowOpen && tts.speaking}
          onClose={() => setTextFollowOpen(false)}
        />
      )}

      {/* Reading time estimate */}
      {isAuthenticated && !ttsOpen && (
        <ReadingEstimator
          estimate={getEstimate(currentPage, hasFullAccess ? totalPages : accessiblePages)}
        />
      )}

      {/* Progress bar */}
      <div
        className={`fixed bottom-0 left-0 right-0 h-1 bg-gray-800 z-10 transition-opacity duration-300 ${isImmersive && !showImmersiveControls ? 'opacity-35' : 'opacity-100'
          }`}
        style={{
          bottom: 'max(0px, env(safe-area-inset-bottom))',
        }}
      >
        <div
          className="h-full bg-indigo-500 transition-all duration-300"
          style={{
            width: `${(currentPage / (hasFullAccess ? totalPages : accessiblePages)) * 100}%`,
          }}
        />
      </div>

      {!hasFullAccess && currentPage >= accessiblePages && (
        <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-gray-900 via-gray-900/95 to-transparent p-4 sm:p-8 text-center z-20">
          <p className="text-white text-sm sm:text-lg mb-2 sm:mb-3">Preview ended</p>
          <button
            onClick={onPurchaseRequired}
            className="px-5 py-2.5 sm:px-6 sm:py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 text-sm sm:text-base"
          >
            Purchase to Continue
          </button>
        </div>
      )}
      {/* Mobile Bottom Navigation Bar */}
      {isAuthenticated && (
        <div
          className={`md:hidden w-full border-t backdrop-blur-md z-30 transition-all duration-300 ${isImmersive && !showImmersiveControls
            ? 'translate-y-full opacity-0 pointer-events-none'
            : 'translate-y-0 opacity-100'
            } ${prefs?.readerTheme === 'dark' || prefs?.readerTheme === 'forest'
              ? 'bg-slate-900/95 border-slate-850 text-slate-300'
              : prefs?.readerTheme === 'sepia'
                ? 'bg-amber-100/95 border-amber-200/80 text-amber-950'
                : prefs?.readerTheme === 'cream'
                  ? 'bg-orange-50/95 border-orange-200/80 text-orange-950'
                  : 'bg-white/95 border-slate-200 text-slate-800'
            }`}
          style={{
            paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
          }}
        >
          <div className="flex items-center justify-around h-14 px-2">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  disabled={item.disabled}
                  className={`flex flex-col items-center justify-center flex-1 h-full gap-1 text-[10px] font-medium transition-colors disabled:opacity-30 ${item.active
                    ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                    : 'text-inherit opacity-70 active:opacity-100'
                    }`}
                  aria-pressed={item.active}
                >
                  <Icon className="text-lg" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PdfReader;