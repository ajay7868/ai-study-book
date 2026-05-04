import api from './axiosInstance';

export const followUser = (userId) => api.post(`/social/follow/${userId}`);

export const unfollowUser = (userId) => api.delete(`/social/follow/${userId}`);

export const getFollowers = () => api.get('/social/followers');

export const getFollowing = () => api.get('/social/following');

export const getFeed = (limit = 20) => api.get('/social/feed', { params: { limit } });

export const getPublicProfile = (userId) => api.get(`/social/profile/${userId}`);
