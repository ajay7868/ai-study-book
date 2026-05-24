import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import toast from 'react-hot-toast';
import { flushOfflineQueue, getPendingCount } from '../utils/offlineQueue';
import { FiWifiOff, FiRefreshCw } from 'react-icons/fi';

const OfflineContext = createContext({
  isOnline: true,
  pendingCount: 0,
});

export function useOffline() {
  return useContext(OfflineContext);
}

function OfflineBanner({ pendingCount, syncing }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-gray-900 text-white text-sm font-medium shadow-xl ring-1 ring-white/10 select-none"
    >
      {syncing ? (
        <>
          <FiRefreshCw className="animate-spin text-indigo-400 shrink-0" />
          <span>Syncing offline changes…</span>
        </>
      ) : (
        <>
          <FiWifiOff className="text-amber-400 shrink-0" />
          <span>
            You&apos;re offline
            {pendingCount > 0 && (
              <span className="ml-1 text-amber-300">
                · {pendingCount} change{pendingCount !== 1 ? 's' : ''} will sync when reconnected
              </span>
            )}
          </span>
        </>
      )}
    </div>
  );
}

export function OfflineProvider({ children }) {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const wasOfflineRef = useRef(false);

  // Refresh pending count whenever the component re-renders (poll)
  const refreshCount = useCallback(async () => {
    const n = await getPendingCount();
    setPendingCount(n);
  }, []);

  useEffect(() => {
    refreshCount();
    const id = setInterval(refreshCount, 8000);
    return () => clearInterval(id);
  }, [refreshCount]);

  const handleOnline = useCallback(async () => {
    setIsOnline(true);
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setSyncing(true);
      try {
        const synced = await flushOfflineQueue();
        if (synced > 0) {
          toast.success(`Synced ${synced} offline change${synced !== 1 ? 's' : ''}`, {
            icon: '✅',
            duration: 3000,
          });
        }
        setPendingCount(0);
      } finally {
        setSyncing(false);
      }
    }
  }, []);

  const handleOffline = useCallback(() => {
    setIsOnline(false);
    wasOfflineRef.current = true;
    refreshCount();
  }, [refreshCount]);

  useEffect(() => {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [handleOnline, handleOffline]);

  return (
    <OfflineContext.Provider value={{ isOnline, pendingCount, refreshCount }}>
      {children}
      {(!isOnline || syncing) && (
        <OfflineBanner pendingCount={pendingCount} syncing={syncing} />
      )}
    </OfflineContext.Provider>
  );
}
