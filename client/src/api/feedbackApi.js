import api from './axiosInstance';

export const submitFeedback = (payload) => api.post('/feedback', payload);
