import api from './axiosInstance';

export const getReferralCode = () => api.get('/referrals/code');
export const getReferralStats = () => api.get('/referrals/stats');
export const applyReferral = (referralCode, userId) => api.post('/referrals/apply', { referralCode, userId });
