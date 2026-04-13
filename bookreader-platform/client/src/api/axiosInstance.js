import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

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

// Response interceptor: handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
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
