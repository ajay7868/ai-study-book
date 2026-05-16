export function getPreferredReaderImageFormat() {
  if (typeof document === 'undefined') return 'webp';
  const canvas = document.createElement('canvas');
  if (!canvas.getContext) return 'png';
  try {
    const webp = canvas.toDataURL('image/webp');
    if (webp.startsWith('data:image/webp')) return 'webp';
  } catch {
    // ignore capability checks and fallback to png
  }
  return 'png';
}
