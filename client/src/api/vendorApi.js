import api from './axiosInstance';

// Auth - Email
export const vendorRegister = (data) => api.post('/vendor/register', data);
export const vendorLogin = (data) => api.post('/vendor/login', data);

// Auth - Mobile OTP
export const vendorSendOtp = (phone) => api.post('/vendor/send-otp', { phone });
export const vendorVerifyOtp = (phone, otp) => api.post('/vendor/verify-otp', { phone, otp });

export const getVendorMe = () => api.get('/vendor/me');
export const updateVendorProfile = (data) => api.put('/vendor/me', data);

// Books
export const getVendorBooks = (params) => api.get('/vendor/books', { params });
export const uploadVendorBook = (formData) => api.post('/vendor/books', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const updateVendorBook = (id, formData) => api.put(`/vendor/books/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const deleteVendorBook = (id) => api.delete(`/vendor/books/${id}`);
export const tagVendorPyq = (id, data) => api.post(`/vendor/books/${id}/pyq`, data);

// Dashboard
export const getVendorDashboard = () => api.get('/vendor/dashboard');
export const getVendorPayouts = () => api.get('/vendor/payouts');
export const getVendorQA = (params) => api.get('/vendor/qa', { params });
export const answerVendorQA = (qaId, answer) => api.put(`/vendor/qa/${qaId}/answer`, { answer });
export const addVendorQAReply = (qaId, content) => api.post(`/vendor/qa/${qaId}/reply`, { content });

// Analytics
export const getVendorReadsAnalytics = () => api.get('/vendor/analytics/reads');
export const getVendorDropoffAnalytics = (bookId) => api.get(`/vendor/analytics/dropoff/${bookId}`);
export const getVendorRevenueAnalytics = () => api.get('/vendor/analytics/revenue');

// Admin vendor management
export const getAdminVendors = (params) => api.get('/admin/vendors', { params });
export const getAdminVendorById = (id) => api.get(`/admin/vendors/${id}`);
export const approveVendor = (id) => api.put(`/admin/vendors/${id}/approve`);
export const rejectVendor = (id, reason) => api.put(`/admin/vendors/${id}/reject`, { reason });
export const suspendVendor = (id) => api.put(`/admin/vendors/${id}/suspend`);
export const restoreVendor = (id) => api.put(`/admin/vendors/${id}/restore`);
export const updateVendorCommission = (id, commissionRate) => api.put(`/admin/vendors/${id}/commission`, { commissionRate });
export const getPendingVendorBooks = () => api.get('/admin/vendor-books/pending');
export const approveVendorBook = (bookId) => api.put(`/admin/vendor-books/${bookId}/approve`);
export const rejectVendorBook = (bookId) => api.put(`/admin/vendor-books/${bookId}/reject`);
export const restoreVendorBook = (bookId) => api.put(`/admin/vendor-books/${bookId}/restore`);
