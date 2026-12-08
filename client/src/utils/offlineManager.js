const CACHE_PREFIX = 'swps-offline-v1-';
const RAW_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
// Enforce HTTPS in production to protect auth tokens in transit
const API_URL = import.meta.env.PROD && RAW_API_URL.startsWith('http://')
  ? RAW_API_URL.replace('http://', 'https://')
  : RAW_API_URL;

class OfflineManager {
  /**
   * Download all pages for a book into Cache API and save metadata to IndexedDB.
   * @param {string} bookId
   * @param {object} manifest - full offline manifest response (pages + bookMeta)
   * @param {function} onProgress - (downloaded, total) => void
   */
  async downloadBook(bookId, manifest, onProgress) {
    const { pages, bookMeta } = manifest;
    const cacheName = `${CACHE_PREFIX}${bookId}`;
    const cache = await caches.open(cacheName);
    const token = localStorage.getItem('token');
    const total = pages.length;
    let downloaded = 0;

    // Save book metadata to IndexedDB so the reader can open offline
    if (bookMeta) {
      const { saveBookMeta } = await import('./offlineQueue.js');
      await saveBookMeta(bookId, bookMeta);
    }

    // Download 4 pages concurrently
    const concurrency = 4;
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
            await cache.put(item.url, response.clone());
          }
        } catch {
          // Skip failed pages silently — they can be loaded online later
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
   * Remove a cached book (pages + metadata)
   */
  async removeBook(bookId) {
    const cacheName = `${CACHE_PREFIX}${bookId}`;
    const { removeBookMeta } = await import('./offlineQueue.js');
    await removeBookMeta(bookId);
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
   * Try to get a page from cache (tries current dpr, then offline default dpr=2, then legacy key).
   * @param {number} [dpr] clamped devicePixelRatio from the live reader
   */
  async getCachedPage(bookId, pageNum, dpr = 1) {
    const cacheName = `${CACHE_PREFIX}${bookId}`;
    const exists = await caches.has(cacheName);
    if (!exists) return null;

    const cache = await caches.open(cacheName);
    const base = `/api/reader/${bookId}/page/${pageNum}`;
    const tryPaths = [];
    const dr = Number(dpr);
    if (Number.isFinite(dr) && dr > 1) {
      tryPaths.push(`${base}?dpr=${dr}&fmt=webp`);
      tryPaths.push(`${base}?dpr=${dr}&fmt=png`);
      tryPaths.push(`${base}?dpr=${dr}`);
    }
    tryPaths.push(`${base}?dpr=2&fmt=webp`);
    tryPaths.push(`${base}?dpr=2&fmt=png`);
    tryPaths.push(`${base}?dpr=2`);
    tryPaths.push(`${base}?dpr=1&fmt=webp`);
    tryPaths.push(`${base}?dpr=1&fmt=png`);
    tryPaths.push(base);

    for (const p of tryPaths) {
      const response = await cache.match(p);
      if (response) return response.blob();
    }
    return null;
  }

  /**
   * Drop one cached page. Leaves any other pages of that book in place.
   */
  async removeCachedPage(bookId, pageNum) {
    const cacheName = `${CACHE_PREFIX}${bookId}`;
    if (!(await caches.has(cacheName))) return;
    const cache = await caches.open(cacheName);
    const suffix = `/page/${pageNum}`;
    const keys = await cache.keys();
    await Promise.all(keys.map((request) => {
      const path = new URL(request.url).pathname;
      if (path.endsWith(suffix)) return cache.delete(request);
      return null;
    }));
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
