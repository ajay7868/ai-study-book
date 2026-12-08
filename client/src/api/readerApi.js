import api from './axiosInstance';
import { getClampedReaderDpr } from '../utils/readerDpr';
import { getPreferredReaderImageFormat } from '../utils/readerImageFormat';

export const getBookReaderInfo = (bookId) => api.get(`/reader/${bookId}/info`);

/**
 * @param {string} bookId
 * @param {number} pageNum
 * @param {number} [dpr] device pixel ratio (defaults to clamped `window.devicePixelRatio`)
 */
export const getPageImage = (bookId, pageNum, dpr = getClampedReaderDpr()) => {
  const config = { responseType: 'blob' };
  const params = { fmt: getPreferredReaderImageFormat() };
  const x = Number(dpr);
  if (Number.isFinite(x) && x > 1) params.dpr = x;
  config.params = params;
  return api.get(`/reader/${bookId}/page/${pageNum}`, config);
};

export const getOfflineManifest = (bookId) => api.get(`/reader/${bookId}/offline-manifest`);
export const searchInsideBook = (bookId, q, limit = 10) => api.get(`/reader/${bookId}/search`, { params: { q, limit } });
export const getBookChapters = (bookId) => api.get(`/reader/${bookId}/chapters`);
export const getPageTextContent = (bookId, pageNum) => api.get(`/reader/${bookId}/page/${pageNum}/text`);
export const getPageTextLayer = (bookId, pageNum) => api.get(`/reader/${bookId}/page/${pageNum}/text-layer`);
export const getPagePyq = (bookId, pageNum) => api.get(`/reader/${bookId}/page/${pageNum}/pyq`);
