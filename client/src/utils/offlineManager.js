const CACHE_PREFIX = 'swps-offline-v1-';
const RAW_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
// Enforce HTTPS in production to protect auth tokens in transit
const API_URL = import.meta.env.PROD && RAW_API_URL.startsWith('http://')
  ? RAW_API_URL.replace('http://', 'https://')
  : RAW_API_URL;

class OfflineManager {
  /**
   * Download all pages for a book into Cache API
   * @param {string} bookId
   * @param {Array} pages - [{page, url}] from offline manifest
   * @param {function} onProgress - (downloaded, total) => void
   * @returns {Promise<void>}
   */
  async downloadBook(bookId, pages, onProgress) {
    const cacheName = `${CACHE_PREFIX}${bookId}`;
    const cache = await caches.open(cacheName);
    const token = localStorage.getItem('token');
    const total = pages.length;
    let downloaded = 0;

    // Download 3 pages concurrently
    const concurrency = 3;
    const queue = [...pages];

    const worker = async () => {
      while (queue.length > 0) {
        const item = queue.shift();
        if (!item) break;

        const fullUrl = `${API_URL.replace('/api', '')}${item.url}`;
        try {
          const response = await fetch(fullUrl, {
            headers: { Authorization: `Bearer ${token}` },
          });

          if (response.ok) {
            // Clone and store with a clean cache key
            await cache.put(item.url, response.clone());
          }
        } catch {
          // Skip failed pages silently
        }

        downloaded++;
        onProgress?.(downloaded, total);
      }
    };

    const workers = Array.from({ length: concurrency }, () => worker());
    await Promise.all(workers);
  }

  /**
   * Check if a book is cached
   */
  async isBookCached(bookId) {
    const cacheName = `${CACHE_PREFIX}${bookId}`;
    const exists = await caches.has(cacheName);
    if (!exists) return { cached: false, pageCount: 0 };

    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    return { cached: keys.length > 0, pageCount: keys.length };
  }

  /**
   * Remove a cached book
   */
  async removeBook(bookId) {
    const cacheName = `${CACHE_PREFIX}${bookId}`;
    return caches.delete(cacheName);
  }

  /**
   * Get all cached books
   */
  async getCachedBooks() {
    const cacheNames = await caches.keys();
    const offlineCaches = cacheNames.filter((n) => n.startsWith(CACHE_PREFIX));

    const books = [];
    for (const name of offlineCaches) {
      const bookId = name.replace(CACHE_PREFIX, '');
      const cache = await caches.open(name);
      const keys = await cache.keys();
      books.push({ bookId, pageCount: keys.length });
    }
    return books;
  }

  /**
   * Try to get a page from cache
   */
  async getCachedPage(bookId, pageNum) {
    const cacheName = `${CACHE_PREFIX}${bookId}`;
    const exists = await caches.has(cacheName);
    if (!exists) return null;

    const cache = await caches.open(cacheName);
    const response = await cache.match(`/api/reader/${bookId}/page/${pageNum}`);
    if (!response) return null;
    return response.blob();
  }

  /**
   * Estimate storage for a book (rough: ~200KB per page)
   */
  estimateSize(pageCount) {
    const bytes = pageCount * 200 * 1024;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${Math.round(bytes / (1024 * 1024))} MB`;
  }
}

export default new OfflineManager();
