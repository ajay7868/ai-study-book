import api from './axiosInstance';

// Streams
export const getStreams = () => api.get('/university/streams');
export const createStream = (data) => api.post('/university/streams', data);
export const updateStream = (id, data) => api.put(`/university/streams/${id}`, data);
export const deleteStream = (id) => api.delete(`/university/streams/${id}`);

// Semesters
export const getSemesters = (streamId) => api.get(`/university/streams/${streamId}/semesters`);
export const createSemester = (streamId, data) => api.post(`/university/streams/${streamId}/semesters`, data);
export const updateSemester = (id, data) => api.put(`/university/semesters/${id}`, data);
export const deleteSemester = (id) => api.delete(`/university/semesters/${id}`);

// Courses
export const getCourses = (semesterId) => api.get(`/university/semesters/${semesterId}/courses`);
export const createCourse = (semesterId, data) => api.post(`/university/semesters/${semesterId}/courses`, data);
export const updateCourse = (id, data) => api.put(`/university/courses/${id}`, data);
export const deleteCourse = (id) => api.delete(`/university/courses/${id}`);

// Teachers
export const getTeachers = (params) => api.get('/university/teachers', { params });
export const inviteTeacher = (data) => api.post('/university/teachers/invite', data);
export const updateTeacher = (id, data) => api.put(`/university/teachers/${id}`, data);
export const removeTeacher = (id) => api.delete(`/university/teachers/${id}`);
export const getTeacherActivity = (id) => api.get(`/university/teachers/${id}/activity`);

// Invite codes
export const getInviteCodes = () => api.get('/university/invite-codes');
export const createInviteCode = (data) => api.post('/university/invite-codes', data);
export const updateInviteCode = (id, data) => api.put(`/university/invite-codes/${id}`, data);
export const deleteInviteCode = (id) => api.delete(`/university/invite-codes/${id}`);

// Books
export const getUniversityBooks = (params) => api.get('/university/books', { params });
export const uploadUniversityBook = (formData) => api.post('/university/books', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const updateUniversityBook = (id, formData) => api.put(`/university/books/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const deleteUniversityBook = (id) => api.delete(`/university/books/${id}`);
export const setBookVisibility = (id, data) => api.put(`/university/books/${id}/visibility`, data);

// Analytics
export const getUniversityAnalytics = () => api.get('/university/analytics/overview');
