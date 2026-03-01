import api from './axiosInstance';

export const getBookReaderInfo = (bookId) => api.get(`/reader/${bookId}/info`);

export const getPageImage = (bookId, pageNum) =>
  api.get(`/reader/${bookId}/page/${pageNum}`, {
    responseType: 'blob',
  });
