import api from './axiosInstance';

export const getRevisionQueue = (params) => api.get('/revision', { params });

export const getRevisionPlan = () => api.get('/revision/plan');

export const clearRevision = (id) => api.post(`/revision/${id}/clear`);

export const saveOfflinePage = (bookId, pageNumber) =>
  api.post('/revision/saved-page', { bookId, pageNumber });
