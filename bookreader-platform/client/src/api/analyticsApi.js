import api from './axiosInstance';

export const startSession = (bookId) => api.post('/analytics/session/start', { bookId });

export const endSession = (sessionId, pagesViewed) =>
  api.put(`/analytics/session/${sessionId}/end`, { pagesViewed });

export const sendHeartbeat = (sessionId, currentPage) =>
  api.put(`/analytics/session/${sessionId}/heartbeat`, { currentPage });

export const getMyAnalytics = () => api.get('/analytics/me');
