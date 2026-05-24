import axios from 'axios';
import { queueMutation } from '../utils/offlineQueue';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * API routes where failed writes should be queued for offline sync.
 * Reads (GET) are handled by the Service Worker's cache fallback.
 */
const OFFLINE_QUEUEABLE = [
  '/notes',
  '/bookmarks',
  '/highlights',
  '/progress',
  '/reading-progress',
];

function isQueueable(config) {
  if (!config?.url) return false;
  const method = (config.method || '').toUpperCase();
  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) return false;
  return OFFLINE_QUEUEABLE.some((prefix) => config.url.startsWith(prefix));
}

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle auth errors + offline write queuing
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Network error (offline) — queue writes so they sync on reconnect
    if (!error.response && isQueueable(error.config)) {
      const { url, method, data } = error.config;
      let parsed = null;
      try { parsed = data ? JSON.parse(data) : null; } catch { parsed = null; }
      await queueMutation(method.toUpperCase(), url, parsed);
      // Return a synthetic "queued" response so callers don't see an error
      return Promise.resolve({
        data: { success: true, offline: true, queued: true },
        status: 202,
        statusText: 'Queued',
        headers: {},
        config: error.config,
      });
    }

    if (error.response?.status === 401) {
      const userType = localStorage.getItem('userType');
      const requestUrl = error.config?.url || '';

      // Only clear auth if the 401 came from the user's own auth context
      // e.g., don't log out vendor when /api/auth/me fails (that's for users)
      const isOwnAuthEndpoint =
        (userType === 'vendor' && (requestUrl.startsWith('/vendor') || requestUrl.startsWith('/university'))) ||
        (userType === 'teacher' && requestUrl.startsWith('/teacher')) ||
        (userType === 'admin' && requestUrl.startsWith('/admin')) ||
        (userType === 'user' || !userType);

      if (isOwnAuthEndpoint) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('vendor');
        localStorage.removeItem('teacher');
        localStorage.removeItem('userType');

        const loginPages = ['/admin/login', '/vendor/login', '/teacher/login', '/login'];
        const isOnLoginPage = loginPages.some((p) => window.location.pathname.includes(p));

        if (!isOnLoginPage) {
          if (userType === 'vendor') window.location.href = '/vendor/login';
          else if (userType === 'teacher') window.location.href = '/teacher/login';
          else if (userType === 'admin') window.location.href = '/admin/login';
          else window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
