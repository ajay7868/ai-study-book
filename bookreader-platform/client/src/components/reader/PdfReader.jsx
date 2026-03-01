import { useState, useEffect, useRef, useCallback } from 'react';
import { getPageImage } from '../../api/readerApi';
import { saveProgress } from '../../api/progressApi';
import { startSession, endSession, sendHeartbeat } from '../../api/analyticsApi';
import { useAuth } from '../../context/AuthContext';
import { attachSecurityListeners, detachSecurityListeners } from '../../utils/disableCopyPrint';
import ReaderControls from './ReaderControls';
import StudySidebar from './StudySidebar';
import HighlightOverlay from './HighlightOverlay';
import AiPanel from './AiPanel';
import Loader from '../common/Loader';
import { FiBookmark, FiMoon, FiSun, FiEdit3, FiCpu } from 'react-icons/fi';

const PdfReader = ({ bookId, readerInfo, initialPage = 1, onPurchaseRequired }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [highlightMode, setHighlightMode] = useState(false);
  const [highlightColor, setHighlightColor] = useState('yellow');
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('readerDarkMode') === 'true');
  const pageCache = useRef(new Map());
  const progressTimer = useRef(null);
  const sessionId = useRef(null);
  const heartbeatInterval = useRef(null);
  const pagesViewed = useRef(new Set());
  const { isAuthenticated } = useAuth();

  const { totalPages, accessiblePages, hasFullAccess } = readerInfo;

  // Attach security listeners on mount
  useEffect(() => {
    attachSecurityListeners();
    return () => detachSecurityListeners();
  }, []);

  // Dark mode persistence
  useEffect(() => {
    localStorage.setItem('readerDarkMode', darkMode);
  }, [darkMode]);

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
            sendHeartbeat(sessionId.current, currentPage).catch(() => {});
          }
        }, 60000);
      } catch { /* silent */ }
    };

    initSession();

    return () => {
      clearInterval(heartbeatInterval.current);
      if (sessionId.current) {
        endSession(sessionId.current, [...pagesViewed.current]).catch(() => {});
      }
    };
  }, [bookId, isAuthenticated]);

  // Save progress with debounce
  const debouncedSaveProgress = useCallback(
    (pageNum) => {
      if (!isAuthenticated) return;
      clearTimeout(progressTimer.current);
      progressTimer.current = setTimeout(() => {
        saveProgress(bookId, pageNum).catch(() => {});
      }, 1000);
    },
    [bookId, isAuthenticated]
  );

  useEffect(() => {
    return () => clearTimeout(progressTimer.current);
  }, []);

  // Load and render page
  const loadPage = useCallback(
    async (pageNum) => {
      if (pageNum < 1 || pageNum > totalPages) return;

      if (!hasFullAccess && pageNum > accessiblePages) {
        onPurchaseRequired?.();
        return;
      }

      setLoading(true);
      setError(null);

      try {
        let blob;
        if (pageCache.current.has(pageNum)) {
          blob = pageCache.current.get(pageNum);
        } else {
          const res = await getPageImage(bookId, pageNum);
          blob = res.data;
          pageCache.current.set(pageNum, blob);
        }

        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          setError('Failed to render page');
          URL.revokeObjectURL(url);
        };
        img.src = url;

        setCurrentPage(pageNum);
        pagesViewed.current.add(pageNum);
        debouncedSaveProgress(pageNum);

        if (pageNum < accessiblePages && !pageCache.current.has(pageNum + 1)) {
          getPageImage(bookId, pageNum + 1)
            .then((res) => pageCache.current.set(pageNum + 1, res.data))
            .catch(() => {});
        }
      } catch (err) {
        if (err.response?.status === 403) {
          onPurchaseRequired?.();
        } else {
          setError('Failed to load page');
        }
      } finally {
        setLoading(false);
      }
    },
    [bookId, totalPages, accessiblePages, hasFullAccess, onPurchaseRequired, debouncedSaveProgress]
  );

  useEffect(() => {
    loadPage(initialPage);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        loadPage(currentPage + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        loadPage(currentPage - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPage, loadPage]);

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
      if (deltaX < 0) loadPage(currentPage + 1);
      else loadPage(currentPage - 1);
    }
  };

  return (
    <div className="reader-container flex flex-col items-center bg-gray-900 min-h-screen">
      <ReaderControls
        currentPage={currentPage}
        totalPages={hasFullAccess ? totalPages : accessiblePages}
        zoom={zoom}
        onPageChange={loadPage}
        onZoomChange={setZoom}
        extraButtons={
          isAuthenticated && (
            <div className="flex items-center gap-1">
              {/* Highlight mode toggle */}
              <div className="relative">
                <button
                  onClick={() => setHighlightMode(!highlightMode)}
                  className={`p-2 min-w-[44px] min-h-[44px] flex items-center justify-center ${highlightMode ? 'text-yellow-400' : 'text-gray-300 hover:text-white'}`}
                  title={highlightMode ? 'Exit highlight mode' : 'Highlight mode'}
                >
                  <FiEdit3 className="text-lg" />
                </button>
                {/* Color picker - shown when highlight mode is active */}
                {highlightMode && (
                  <div className="absolute top-full mt-1 right-0 bg-gray-800 border border-gray-600 rounded-lg p-2 flex gap-1.5 z-20">
                    {['yellow', 'green', 'blue', 'pink', 'orange'].map((c) => (
                      <button
                        key={c}
                        onClick={() => setHighlightColor(c)}
                        className={`w-6 h-6 rounded-full border-2 ${highlightColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                        style={{
                          backgroundColor: c === 'yellow' ? '#facc15' : c === 'green' ? '#4ade80' : c === 'blue' ? '#60a5fa' : c === 'pink' ? '#f472b6' : '#fb923c',
                        }}
                        title={c}
                      />
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 text-gray-300 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
                title={darkMode ? 'Light mode' : 'Dark mode'}
              >
                {darkMode ? <FiSun className="text-lg" /> : <FiMoon className="text-lg" />}
              </button>
              <button
                onClick={() => { setAiPanelOpen(!aiPanelOpen); setSidebarOpen(false); }}
                className={`p-2 min-w-[44px] min-h-[44px] flex items-center justify-center ${aiPanelOpen ? 'text-purple-400' : 'text-gray-300 hover:text-white'}`}
                title="AI Study Assistant"
              >
                <FiCpu className="text-lg" />
              </button>
              <button
                onClick={() => { setSidebarOpen(!sidebarOpen); setAiPanelOpen(false); }}
                className={`p-2 min-w-[44px] min-h-[44px] flex items-center justify-center ${sidebarOpen ? 'text-indigo-400' : 'text-gray-300 hover:text-white'}`}
                title="Study tools"
              >
                <FiBookmark className="text-lg" />
              </button>
            </div>
          )
        }
      />

      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center p-2 sm:p-4 w-full overflow-auto"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {loading && !canvasRef.current?.width && <Loader />}

        {error && (
          <div className="text-red-400 text-center">
            <p>{error}</p>
            <button
              onClick={() => loadPage(currentPage)}
              className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm"
            >
              Retry
            </button>
          </div>
        )}

        <div
          className="relative inline-block"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top center',
          }}
        >
          <canvas
            ref={canvasRef}
            className="max-w-full shadow-2xl block"
            style={{
              display: loading && !canvasRef.current?.width ? 'none' : 'block',
              filter: darkMode ? 'invert(1) hue-rotate(180deg)' : 'none',
            }}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
          />
          {/* Highlight overlay on top of canvas */}
          {isAuthenticated && (
            <HighlightOverlay
              bookId={bookId}
              currentPage={currentPage}
              canvasRef={canvasRef}
              isActive={highlightMode}
              selectedColor={highlightColor}
              onHighlightsChange={() => {}}
            />
          )}
        </div>
      </div>

      {/* Highlight mode indicator */}
      {highlightMode && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 bg-yellow-500 text-black px-4 py-1.5 rounded-full text-sm font-medium shadow-lg z-20">
          Highlight Mode ON — Drag on the page to highlight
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

      {/* AI Study Assistant */}
      {isAuthenticated && (
        <AiPanel
          bookId={bookId}
          currentPage={currentPage}
          isOpen={aiPanelOpen}
          onClose={() => setAiPanelOpen(false)}
        />
      )}

      {/* Progress bar */}
      <div className="fixed bottom-0 left-0 right-0 h-1 bg-gray-800 z-10">
        <div
          className="h-full bg-indigo-500 transition-all duration-300"
          style={{
            width: `${(currentPage / (hasFullAccess ? totalPages : accessiblePages)) * 100}%`,
          }}
        />
      </div>

      {!hasFullAccess && currentPage >= accessiblePages && (
        <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-gray-900 via-gray-900/95 to-transparent p-8 text-center">
          <p className="text-white text-lg mb-3">You've reached the end of the preview</p>
          <button
            onClick={onPurchaseRequired}
            className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700"
          >
            Purchase to Continue Reading
          </button>
        </div>
      )}
    </div>
  );
};

export default PdfReader;
