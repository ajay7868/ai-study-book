import api from './axiosInstance';

export const createHighlight = (bookId, data) => api.post(`/highlights/${bookId}`, data);

export const getHighlights = (bookId, page) =>
  api.get(`/highlights/${bookId}`, { params: page ? { page } : {} });

export const updateHighlight = (id, data) => api.put(`/highlights/${id}`, data);

export const deleteHighlight = (id) => api.delete(`/highlights/${id}`);
