import api from './axiosInstance';

export const toggleFavorite = (bookId) => api.post(`/favorites/${bookId}`);

export const getFavorites = (params) => api.get('/favorites', { params });
