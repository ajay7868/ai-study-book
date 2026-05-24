import { useState, useEffect } from 'react';
import { getOfflineManifest } from '../../api/readerApi';
import offlineManager from '../../utils/offlineManager';
import toast from 'react-hot-toast';
import { FiDownload, FiCheck, FiTrash2, FiLoader, FiWifi, FiWifiOff } from 'react-icons/fi';
import { useOffline } from '../../context/OfflineContext';

/**
 * Offline Download Button — appears in both the Reader toolbar and BookDetailPage.
 *
 * variant="reader"   → compact icon-only (toolbar)
 * variant="detail"   → full card with storage estimate (book detail page)
 */
const OfflineDownloadButton = ({ bookId, variant = 'reader' }) => {
  const [status, setStatus] = useState('idle'); // idle | checking | downloading | cached
  const [progress, setProgress] = useState({ downloaded: 0, total: 0 });
  const [cachedPages, setCachedPages] = useState(0);
  const { isOnline } = useOffline();

  useEffect(() => {
    if (!bookId || !('caches' in window)) return;
    setStatus('checking');
    offlineManager.isBookCached(bookId).then(({ cached, pageCount }) => {
      setCachedPages(pageCount);
      setStatus(cached ? 'cached' : 'idle');
    });
  }, [bookId]);

  const handleDownload = async () => {
    if (status === 'downloading' || !isOnline) return;

    try {
      setStatus('downloading');
      setProgress({ downloaded: 0, total: 0 });

      const res = await getOfflineManifest(bookId);
      const manifest = res.data.data; // { pages, bookMeta, totalAccessiblePages }
      const { pages } = manifest;

      const estimatedSize = offlineManager.estimateSize(pages.length);
      toast(`Downloading ${pages.length} pages (~${estimatedSize})…`, { icon: '📥', duration: 3000 });

      await offlineManager.downloadBook(bookId, manifest, (downloaded, total) => {
        setProgress({ downloaded, total });
      });

      setCachedPages(pages.length);
      setStatus('cached');
      toast.success('Book saved for offline reading!', { icon: '✅' });
    } catch (err) {
      setStatus('idle');
      toast.error(err?.response?.status === 403 ? 'Purchase the book to download offline.' : 'Download failed. Try again.');
    }
  };

  const handleRemove = async () => {
    await offlineManager.removeBook(bookId);
    setCachedPages(0);
    setStatus('idle');
    toast('Offline copy removed', { icon: '🗑️' });
  };

  if (!('caches' in window)) return null;

  // ── Reader toolbar variant (compact) ──────────────────────────────────────
  if (variant === 'reader') {
    if (status === 'cached') {
      return (
        <div className="flex items-center gap-1">
          <span className="text-emerald-400 text-xs flex items-center gap-1">
            <FiCheck className="text-sm" />
            {!isOnline ? (
              <FiWifiOff className="text-amber-400 text-xs ml-0.5" aria-label="Reading offline" />
            ) : (
              'Offline'
            )}
          </span>
          <button
            onClick={handleRemove}
            className="p-1 text-gray-500 hover:text-red-400 min-w-[44px] min-h-[44px] flex items-center justify-center"
            title="Remove offline copy"
            aria-label="Remove offline copy"
          >
            <FiTrash2 className="text-sm" />
          </button>
        </div>
      );
    }

    if (status === 'downloading') {
      const pct = progress.total > 0 ? Math.round((progress.downloaded / progress.total) * 100) : 0;
      return (
        <div className="flex items-center gap-2 text-xs text-gray-400" aria-label={`Downloading ${pct}%`}>
          <div className="w-16 h-1.5 bg-gray-700 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
          <span>{pct}%</span>
        </div>
      );
    }

    return (
      <button
        onClick={handleDownload}
        disabled={status === 'checking' || !isOnline}
        className="p-2 text-gray-300 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center disabled:opacity-40"
        title={!isOnline ? 'Connect to internet to download' : 'Download for offline reading'}
        aria-label="Download for offline reading"
      >
        {status === 'checking' ? <FiLoader className="animate-spin text-lg" /> : <FiDownload className="text-lg" />}
      </button>
    );
  }

  // ── Book detail page variant (full card) ──────────────────────────────────
  if (status === 'cached') {
    const size = offlineManager.estimateSize(cachedPages);
    return (
      <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
            <FiCheck className="text-emerald-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-emerald-800">Available offline</p>
            <p className="text-xs text-emerald-600">{cachedPages} pages · {size}</p>
          </div>
        </div>
        <button
          onClick={handleRemove}
          className="text-xs text-red-500 hover:text-red-700 font-medium flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-red-50 transition-colors"
        >
          <FiTrash2 className="text-xs" /> Remove
        </button>
      </div>
    );
  }

  if (status === 'downloading') {
    const pct = progress.total > 0 ? Math.round((progress.downloaded / progress.total) * 100) : 0;
    return (
      <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-indigo-800">Downloading…</p>
          <span className="text-xs font-bold text-indigo-600">{pct}%</span>
        </div>
        <div className="w-full h-2 bg-indigo-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-500 rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-xs text-indigo-600 mt-1.5">
          {progress.downloaded} / {progress.total} pages
        </p>
      </div>
    );
  }

  return (
    <button
      onClick={handleDownload}
      disabled={status === 'checking' || !isOnline}
      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-sm font-semibold text-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      title={!isOnline ? 'Connect to internet to download' : undefined}
    >
      {!isOnline ? (
        <>
          <FiWifiOff className="text-amber-500" />
          <span>Connect to download offline copy</span>
        </>
      ) : status === 'checking' ? (
        <>
          <FiLoader className="animate-spin text-gray-400" />
          <span>Checking…</span>
        </>
      ) : (
        <>
          <FiDownload className="text-indigo-600" />
          <span>Download for offline reading</span>
        </>
      )}
    </button>
  );
};

export default OfflineDownloadButton;
