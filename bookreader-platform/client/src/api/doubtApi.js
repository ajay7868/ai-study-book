import api from './axiosInstance';

export const askDoubt = (bookId, pageNumber, question) =>
  api.post(`/doubts/${bookId}`, { pageNumber, question });

export const getPageDoubts = (bookId, pageNumber) =>
  api.get(`/doubts/${bookId}/${pageNumber}`);

export const getDoubtCounts = (bookId) =>
  api.get(`/doubts/${bookId}/counts`);

export const upvoteDoubt = (id) =>
  api.post(`/doubts/${id}/upvote`);
