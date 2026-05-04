import api from './axiosInstance';

export const toggleWishlist = (bookId) => api.post(`/wishlist/${bookId}`);
export const getWishlist = (params) => api.get('/wishlist', { params });
