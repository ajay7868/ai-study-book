import api from './axiosInstance';
import { getClampedReaderDpr } from '../utils/readerDpr';

export const getBookReaderInfo = (bookId) => api.get(`/reader/${bookId}/info`);

/**
 * @param {string} bookId
 * @param {number} pageNum
 * @param {number} [dpr] device pixel ratio (defaults to clamped `window.devicePixelRatio`)
 */
export const getPageImage = (bookId, pageNum, dpr = getClampedReaderDpr()) => {
  const config = { responseType: 'blob' };
  const x = Number(dpr);
  if (Number.isFinite(x) && x > 1) config.params = { dpr: x };
  return api.get(`/reader/${bookId}/page/${pageNum}`, config);
};

export const getOfflineManifest = (bookId) => api.get(`/reader/${bookId}/offline-manifest`);
