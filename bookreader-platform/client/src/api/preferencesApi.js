import api from './axiosInstance';

export const getPreferences = () => api.get('/preferences');

export const updatePreferences = (data) => api.put('/preferences', data);
