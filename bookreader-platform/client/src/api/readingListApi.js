import api from './axiosInstance';

export const getMyLists = () => api.get('/reading-lists');

export const createList = (data) => api.post('/reading-lists', data);

export const updateList = (id, data) => api.put(`/reading-lists/${id}`, data);

export const deleteList = (id) => api.delete(`/reading-lists/${id}`);

export const addBookToList = (listId, bookId) => api.post(`/reading-lists/${listId}/books`, { bookId });

export const removeBookFromList = (listId, bookId) => api.delete(`/reading-lists/${listId}/books/${bookId}`);

export const getPublicList = (slug) => api.get(`/reading-lists/public/${slug}`);
