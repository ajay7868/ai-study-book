import api from './axiosInstance';

export const getDashboardStats = () => api.get('/admin/dashboard');

export const getUsers = (params) => api.get('/admin/users', { params });

export const getUserById = (id) => api.get(`/admin/users/${id}`);

export const getAdminOrders = (params) => api.get('/admin/orders', { params });

export const revokeOrderAccess = (id) => api.post(`/admin/orders/${id}/revoke`);

export const unlockOrder = (id) => api.post(`/admin/orders/${id}/unlock`);

export const getAdminQA = (params) => api.get('/admin/qa', { params });

export const answerAdminQA = (qaId, answer) => api.put(`/admin/qa/${qaId}/answer`, { answer });

export const addAdminQAReply = (qaId, content) => api.post(`/admin/qa/${qaId}/reply`, { content });
