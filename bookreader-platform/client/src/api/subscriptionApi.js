import api from './axiosInstance';

export const getPlans = () => api.get('/subscriptions/plans');

export const subscribePlan = (planId) => api.post('/subscriptions/subscribe', { planId });

export const verifySubscription = (data) => api.post('/subscriptions/verify', data);

export const getMySubscription = () => api.get('/subscriptions/me');

export const cancelSubscription = () => api.post('/subscriptions/cancel');

// Admin
export const getAdminPlans = () => api.get('/admin/subscription-plans');

export const createPlan = (data) => api.post('/admin/subscription-plans', data);

export const updatePlan = (id, data) => api.put(`/admin/subscription-plans/${id}`, data);

export const deletePlan = (id) => api.delete(`/admin/subscription-plans/${id}`);
