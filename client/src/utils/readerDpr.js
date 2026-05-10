/** Keep in sync with server `PDF_RENDER_QUERY_DPR_MAX` (constants.js). */
export const READER_DPR_MAX = 2.25;

export function getClampedReaderDpr() {
  if (typeof window === 'undefined') return 1;
  const raw = Number(window.devicePixelRatio);
  if (!Number.isFinite(raw) || raw < 1) return 1;
  return Math.min(raw, READER_DPR_MAX);
}
