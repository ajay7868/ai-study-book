import api from './axiosInstance';

export const toggleBookmark = (bookId, pageNumber, label) =>
  api.post(`/bookmarks/${bookId}`, { pageNumber, label });

export const getBookmarks = (bookId) => api.get(`/bookmarks/${bookId}`);

export const deleteBookmark = (id) => api.delete(`/bookmarks/${id}`);
