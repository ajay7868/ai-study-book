import api from './axiosInstance';

export const getStreak = () => api.get('/gamification/streak');
export const getBadges = () => api.get('/gamification/badges');
