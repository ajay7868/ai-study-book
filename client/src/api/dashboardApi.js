import api from './axiosInstance';

export const getStudentDashboard = () => api.get('/dashboard/student');
