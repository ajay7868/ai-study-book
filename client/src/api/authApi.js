import api from './axiosInstance';

export const sendOtp = (phone) => api.post('/auth/send-otp', { phone });

export const verifyOtp = (phone, otp) => api.post('/auth/verify-otp', { phone, otp });

export const getMe = () => api.get('/auth/me');

export const updateProfile = (data) => api.put('/auth/me', data);

export const adminLogin = (email, password) =>
  api.post('/auth/admin/login', { email, password });

export const firebaseVerify = (idToken) =>
  api.post('/auth/firebase-verify', { idToken });
