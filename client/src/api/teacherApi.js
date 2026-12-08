import api from './axiosInstance';

// Auth
export const teacherLogin = (data) => api.post('/teacher/login', data);
// data: { email, token, newPassword } (invite setup) or { email, currentPassword, newPassword } (password change)
export const teacherSetPassword = (data) => api.post('/teacher/set-password', data);

// Profile
export const getTeacherProfile = () => api.get('/teacher/me');
export const updateTeacherProfile = (data) => api.put('/teacher/me', data);

// Books
export const getTeacherBooks = (params) => api.get('/teacher/books', { params });
export const uploadTeacherBook = (formData) => api.post('/teacher/books', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const updateTeacherBook = (id, formData) => api.put(`/teacher/books/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const deleteTeacherBook = (id) => api.delete(`/teacher/books/${id}`);
export const setTeacherBookVisibility = (id, data) => api.put(`/teacher/books/${id}/visibility`, data);
export const tagTeacherPyq = (id, data) => api.post(`/teacher/books/${id}/pyq`, data);

// Analytics
export const getTeacherReadsAnalytics = () => api.get('/teacher/analytics/reads');
export const getTeacherOverviewAnalytics = () => api.get('/teacher/analytics/overview');
export const getTeacherQA = (params) => api.get('/teacher/qa', { params });
export const answerTeacherQA = (qaId, answer) => api.put(`/teacher/qa/${qaId}/answer`, { answer });
export const addTeacherQAReply = (qaId, content) => api.post(`/teacher/qa/${qaId}/reply`, { content });

// Curriculum (read-only)
export const getTeacherStreams = () => api.get('/teacher/streams');
export const getTeacherSemesters = (streamId) => api.get(`/teacher/streams/${streamId}/semesters`);
export const getTeacherCourses = (semesterId) => api.get(`/teacher/semesters/${semesterId}/courses`);
