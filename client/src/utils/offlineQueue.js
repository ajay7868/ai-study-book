/**
 * Offline Write Queue — IndexedDB-backed queue for API mutations made while offline.
 *
 * When the user is offline, POST/PATCH/DELETE calls (notes, bookmarks, highlights,
 * reading progress) are saved here. On reconnect, OfflineContext flushes the queue
 * so all changes are synced automatically.
 */

const DB_NAME = 'swps-offline-db';
const DB_VERSION = 1;
const QUEUE_STORE = 'pending-mutations';
const META_STORE = 'book-meta';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'bookId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ─── Write Queue ────────────────────────────────────────────────────────────

/**
 * Add a failed API mutation to the pending queue.
 * @param {'POST'|'PATCH'|'PUT'|'DELETE'} method
 * @param {string} url  e.g. '/notes', '/bookmarks/abc123'
 * @param {object|null} data  request body
 */
export async function queueMutation(method, url, data = null) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      tx.objectStore(QUEUE_STORE).add({ method, url, data, timestamp: Date.now() });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Count how many mutations are waiting to sync.
 */
export async function getPendingCount() {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(QUEUE_STORE, 'readonly');
      const req = tx.objectStore(QUEUE_STORE).count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

/**
 * Flush all queued mutations to the server. Returns the number of successfully
 * synced items. Stops on the first network failure so order is preserved.
 */
export async function flushOfflineQueue() {
  try {
    const db = await openDB();
    const all = await new Promise((resolve) => {
      const tx = db.transaction(QUEUE_STORE, 'readonly');
      const req = tx.objectStore(QUEUE_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });

    if (!all.length) return 0;

    const token = localStorage.getItem('token');
    const rawBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const base = import.meta.env.PROD && rawBase.startsWith('http://')
      ? rawBase.replace('http://', 'https://')
      : rawBase;

    let synced = 0;
    for (const item of all) {
      try {
        const res = await fetch(`${base}${item.url}`, {
          method: item.method,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: item.data != null ? JSON.stringify(item.data) : undefined,
        });

        // 2xx or 4xx (e.g. 409 conflict, 404 deleted) — either way, remove from queue
        if (res.ok || (res.status >= 400 && res.status < 500)) {
          await new Promise((resolve) => {
            const tx = db.transaction(QUEUE_STORE, 'readwrite');
            tx.objectStore(QUEUE_STORE).delete(item.id);
            tx.oncomplete = resolve;
          });
          synced++;
        } else {
          break; // server error — try again later
        }
      } catch {
        break; // still offline
      }
    }
    return synced;
  } catch {
    return 0;
  }
}

// ─── Book Metadata Cache ─────────────────────────────────────────────────────

/**
 * Save book reader-info to IndexedDB so the reader page can open offline.
 */
export async function saveBookMeta(bookId, data) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ bookId, data, savedAt: Date.now() });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* silent */ }
}

/**
 * Load saved book reader-info from IndexedDB.
 */
export async function loadBookMeta(bookId) {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get(bookId);
      req.onsuccess = () => resolve(req.result?.data ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function removeBookMeta(bookId) {
  try {
    const db = await openDB();
    await new Promise((resolve) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).delete(bookId);
      tx.oncomplete = resolve;
    });
  } catch { /* silent */ }
}
