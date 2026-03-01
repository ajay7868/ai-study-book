import api from './axiosInstance';

export const getDashboardStats = () => api.get('/admin/dashboard');

export const getUsers = (params) => api.get('/admin/users', { params });

export const getUserById = (id) => api.get(`/admin/users/${id}`);

export const getAdminOrders = (params) => api.get('/admin/orders', { params });
