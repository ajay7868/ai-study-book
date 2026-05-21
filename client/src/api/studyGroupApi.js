import api from './axiosInstance';

export const getMyStudyGroups = () => api.get('/study-groups/mine');
export const getPublicStudyGroups = (limit = 8) =>
  api.get('/study-groups/public', { params: { limit } });

export const joinStudyGroupByInviteCode = (inviteCode) =>
  api.post('/study-groups/join', { inviteCode });
export const joinStudyGroupById = (groupId) => api.post(`/study-groups/${groupId}/join`);

export const createStudyGroup = (payload) => api.post('/study-groups', payload);
