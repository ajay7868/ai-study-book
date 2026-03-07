import api from './axiosInstance';

export const getBookQA = (bookId, params) => api.get(`/author-qa/${bookId}`, { params });

export const askAuthorQuestion = (bookId, question) => api.post(`/author-qa/${bookId}`, { question });

export const addQAReply = (qaId, content) => api.post(`/author-qa/${qaId}/reply`, { content });

export const upvoteQA = (qaId) => api.put(`/author-qa/${qaId}/upvote`);
