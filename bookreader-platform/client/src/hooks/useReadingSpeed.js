import { useState, useEffect, useRef } from 'react';
import { getReadingSpeed } from '../api/analyticsApi';

const DEFAULT_SECONDS_PER_PAGE = 90; // fallback: ~1.5 min per page

const useReadingSpeed = (bookId, isAuthenticated) => {
  const [avgSecondsPerPage, setAvgSecondsPerPage] = useState(DEFAULT_SECONDS_PER_PAGE);
  const [hasServerData, setHasServerData] = useState(false);
  const pageTimestamps = useRef([]);

  // Fetch server-side average on mount
  useEffect(() => {
    if (!bookId || !isAuthenticated) return;

    getReadingSpeed(bookId)
      .then((res) => {
        const data = res.data.data;
        if (data.hasData && data.avgSecondsPerPage > 0) {
          setAvgSecondsPerPage(data.avgSecondsPerPage);
          setHasServerData(true);
        }
      })
      .catch(() => {});
  }, [bookId, isAuthenticated]);

  // Track local page transitions for real-time estimation
  const recordPageView = (pageNum) => {
    const now = Date.now();
    pageTimestamps.current.push({ page: pageNum, time: now });

    // Keep only last 20 transitions
    if (pageTimestamps.current.length > 20) {
      pageTimestamps.current = pageTimestamps.current.slice(-20);
    }

    // Compute local average from transitions (if we have at least 2)
    if (pageTimestamps.current.length >= 2) {
      const transitions = [];
      for (let i = 1; i < pageTimestamps.current.length; i++) {
        const dt = (pageTimestamps.current[i].time - pageTimestamps.current[i - 1].time) / 1000;
        // Only count reasonable page times (5s - 600s)
        if (dt >= 5 && dt <= 600) {
          transitions.push(dt);
        }
      }

      if (transitions.length > 0) {
        const localAvg = transitions.reduce((a, b) => a + b, 0) / transitions.length;
        // Blend local with server data if available, otherwise use local
        if (hasServerData) {
          setAvgSecondsPerPage(Math.round((avgSecondsPerPage + localAvg) / 2));
        } else {
          setAvgSecondsPerPage(Math.round(localAvg));
        }
      }
    }
  };

  const getEstimate = (currentPage, totalPages) => {
    const remaining = totalPages - currentPage;
    if (remaining <= 0) return null;

    const totalSeconds = remaining * avgSecondsPerPage;
    const minutes = Math.ceil(totalSeconds / 60);

    if (minutes < 1) return '< 1 min left';
    if (minutes === 1) return '~1 min left';
    if (minutes < 60) return `~${minutes} min left`;
    const hours = Math.floor(minutes / 60);
    const remainMinutes = minutes % 60;
    if (remainMinutes === 0) return `~${hours}h left`;
    return `~${hours}h ${remainMinutes}m left`;
  };

  return { avgSecondsPerPage, getEstimate, recordPageView };
};

export default useReadingSpeed;
