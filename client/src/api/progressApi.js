import api from './axiosInstance';

export const saveProgress = (bookId, pageNumber) =>
  api.put(`/progress/${bookId}`, { pageNumber });

export const getProgress = (bookId) => api.get(`/progress/${bookId}`);

export const getContinueReading = (limit = 6) =>
  api.get('/progress', { params: { limit } });
