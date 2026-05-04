import { useState, useEffect } from 'react';
import { getOfflineManifest } from '../../api/readerApi';
import offlineManager from '../../utils/offlineManager';
import toast from 'react-hot-toast';
import { FiDownload, FiCheck, FiTrash2 } from 'react-icons/fi';

const OfflineDownloadButton = ({ bookId }) => {
  const [status, setStatus] = useState('idle'); // idle, checking, downloading, cached
  const [progress, setProgress] = useState({ downloaded: 0, total: 0 });

  useEffect(() => {
    if (!bookId || !('caches' in window)) return;

    setStatus('checking');
    offlineManager.isBookCached(bookId).then(({ cached }) => {
      setStatus(cached ? 'cached' : 'idle');
    });
  }, [bookId]);

  const handleDownload = async () => {
    if (status === 'downloading') return;

    try {
      setStatus('downloading');

      const res = await getOfflineManifest(bookId);
      const { pages } = res.data.data;

      const estimatedSize = offlineManager.estimateSize(pages.length);
      toast(`Downloading ${pages.length} pages (~${estimatedSize})...`, { icon: '📥' });

      await offlineManager.downloadBook(bookId, pages, (downloaded, total) => {
        setProgress({ downloaded, total });
      });

      setStatus('cached');
      toast.success('Book saved for offline reading!');
    } catch {
      setStatus('idle');
      toast.error('Download failed. Please try again.');
    }
  };

  const handleRemove = async () => {
    await offlineManager.removeBook(bookId);
    setStatus('idle');
    toast.success('Offline data removed');
  };

  // Don't show if Cache API not available
  if (!('caches' in window)) return null;

  if (status === 'cached') {
    return (
      <div className="flex items-center gap-1">
        <span className="text-green-400 text-xs flex items-center gap-1">
          <FiCheck className="text-sm" /> Offline
        </span>
        <button
          onClick={handleRemove}
          className="p-1 text-gray-500 hover:text-red-400 min-w-[44px] min-h-[44px] flex items-center justify-center"
          title="Remove offline data"
        >
          <FiTrash2 className="text-sm" />
        </button>
      </div>
    );
  }

  if (status === 'downloading') {
    const pct = progress.total > 0 ? Math.round((progress.downloaded / progress.total) * 100) : 0;
    return (
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <div className="w-16 h-1.5 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span>{pct}%</span>
      </div>
    );
  }

  return (
    <button
      onClick={handleDownload}
      disabled={status === 'checking'}
      className="p-2 text-gray-300 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center disabled:opacity-50"
      title="Download for offline reading"
    >
      <FiDownload className="text-lg" />
    </button>
  );
};

export default OfflineDownloadButton;
