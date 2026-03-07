import api from './axiosInstance';

export const startSession = (bookId) => api.post('/analytics/session/start', { bookId });

export const endSession = (sessionId, pagesViewed) =>
  api.put(`/analytics/session/${sessionId}/end`, { pagesViewed });

export const sendHeartbeat = (sessionId, currentPage) =>
  api.put(`/analytics/session/${sessionId}/heartbeat`, { currentPage });

export const getMyAnalytics = () => api.get('/analytics/me');

export const getReadingSpeed = (bookId) => api.get(`/analytics/reading-speed/${bookId}`);

export const getTasteProfile = () => api.get('/analytics/taste-profile');

export const getHeatmap = () => api.get('/analytics/heatmap');

export const getCalendar = (months = 3) => api.get('/analytics/calendar', { params: { months } });
