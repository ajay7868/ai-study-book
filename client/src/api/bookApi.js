import api from './axiosInstance';

export const getBooks = (params) => api.get('/books', { params });

export const getBookById = (id) => api.get(`/books/${id}`);

export const createBook = (formData) =>
  api.post('/books', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const updateBook = (id, formData) =>
  api.put(`/books/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const deleteBook = (id) => api.delete(`/books/${id}`);

export const moodSearch = (query) => api.post('/books/mood-search', { query });

export const getPublicStats = () => api.get('/books/public-stats');
