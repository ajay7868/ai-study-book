import api from './axiosInstance';

export const getRecommendations = () => api.get('/recommendations');

export const refreshRecommendations = () => api.post('/recommendations/refresh');
