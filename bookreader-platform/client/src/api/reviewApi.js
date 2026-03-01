import api from './axiosInstance';

export const getReviews = (bookId, params) => api.get(`/reviews/${bookId}`, { params });

export const createReview = (bookId, data) => api.post(`/reviews/${bookId}`, data);

export const updateReview = (id, data) => api.put(`/reviews/${id}`, data);

export const deleteReview = (id) => api.delete(`/reviews/${id}`);

export const getAdminReviews = (params) => api.get('/admin/reviews', { params });

export const moderateReview = (id, isApproved) => api.put(`/admin/reviews/${id}`, { isApproved });

export const adminDeleteReview = (id) => api.delete(`/admin/reviews/${id}`);
