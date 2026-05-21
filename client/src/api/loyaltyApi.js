import api from './axiosInstance';

export const getMyLoyalty = () => api.get('/loyalty/me');
