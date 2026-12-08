const crypto = require('crypto');
const { createCanvas, loadImage } = require('canvas');

function watermarkPlacement(userId) {
  const hash = crypto.createHash('sha256').update(String(userId)).digest();
  const x = Math.round((0.08 + (hash.readUInt32BE(0) / 0xffffffff) * 0.62) * 1000) / 1000;
  const y = Math.round((0.18 + (hash.readUInt32BE(4) / 0xffffffff) * 0.62) * 1000) / 1000;
  return { x, y };
}

function watermarkLabel({ userId, phone }) {
  const id = String(userId || '').slice(-4);
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return id;
  return `${id} ${digits.slice(-4)}`;
}

function buildRenderCacheName({ version, pageNumber, scaleTag, format }) {
  const normalized = format === 'jpg' ? 'jpeg' : format;
  const ext = normalized === 'jpeg' ? 'jpg' : normalized;
  return `v-${version}-page-${pageNumber}-${scaleTag}.${ext}`;
}

async function stampPageImage(buffer, format, label, placement) {
  const img = await loadImage(buffer);
  const canvas = createCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#1e293b';
  const size = Math.max(12, Math.round(img.width * 0.045));
  ctx.font = `${size}px sans-serif`;
  ctx.fillText(String(label).slice(0, 24), placement.x * img.width, Math.max(size, placement.y * img.height));
  ctx.restore();

  if (format === 'jpeg' || format === 'jpg') {
    return { buffer: canvas.toBuffer('image/jpeg'), contentType: 'image/jpeg', format: 'jpeg' };
  }
  if (format === 'webp') {
    try {
      const webp = canvas.toBuffer('image/webp');
      if (Buffer.isBuffer(webp) && webp.length > 0) {
        return { buffer: webp, contentType: 'image/webp', format: 'webp' };
      }
    } catch {
      // Host without a WebP encoder still returns a stamped PNG.
    }
  }
  return { buffer: canvas.toBuffer('image/png'), contentType: 'image/png', format: 'png' };
}

module.exports = {
  watermarkPlacement,
  watermarkLabel,
  buildRenderCacheName,
  stampPageImage,
};
