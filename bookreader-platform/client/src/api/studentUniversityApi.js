import api from './axiosInstance';

export const joinUniversity = (code) => api.post('/university-access/join', { code });
export const getMyUniversities = () => api.get('/university-access/my-universities');
export const getUniversityPrivateBooks = (universityId, params) => api.get(`/university-access/${universityId}/books`, { params });
export const leaveUniversity = (universityId) => api.delete(`/university-access/${universityId}/leave`);
