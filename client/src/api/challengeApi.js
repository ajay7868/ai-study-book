import api from './axiosInstance';

export const getChallenges = (status) => api.get('/challenges', { params: { status } });

export const createChallenge = (data) => api.post('/challenges', data);

export const updateChallenge = (id, data) => api.put(`/challenges/${id}`, data);

export const deleteChallenge = (id) => api.delete(`/challenges/${id}`);
