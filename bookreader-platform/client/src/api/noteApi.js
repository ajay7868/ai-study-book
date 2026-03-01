import api from './axiosInstance';

export const createNote = (bookId, data) => api.post(`/notes/${bookId}`, data);

export const getNotes = (bookId, page) =>
  api.get(`/notes/${bookId}`, { params: page ? { page } : {} });

export const updateNote = (id, data) => api.put(`/notes/${id}`, data);

export const deleteNote = (id) => api.delete(`/notes/${id}`);
