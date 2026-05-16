const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const crypto = require('crypto');
const {
  createCanvas,
  DOMMatrix: CanvasDOMMatrix,
  Path2D: CanvasPath2D,
  ImageData: CanvasImageData,
  Image: CanvasImage,
} = require('canvas');

// Polyfill browser globals that pdfjs-dist expects in Node.js (order: before pdfjs require).
// Without Image, inline bitmaps in PDFs throw: TypeError: Image or Canvas expected (drawImage).
if (typeof globalThis.DOMMatrix === 'undefined') {
  globalThis.DOMMatrix = CanvasDOMMatrix;
}
if (typeof globalThis.Path2D === 'undefined') {
  globalThis.Path2D = CanvasPath2D;
}
if (typeof globalThis.ImageData === 'undefined') {
  globalThis.ImageData = CanvasImageData;
}
if (typeof globalThis.Image === 'undefined') {
  globalThis.Image = CanvasImage;
}

// Use pdfjs-dist v3 legacy build (CommonJS, Node.js compatible)
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');

// Standard 14 fonts (Helvetica, etc.): required for text on many PDFs. On Node, pdf.js
// defaults disableFontFace=true which skips glyphs and yields blank pages — see mozilla/pdf.js#10623.
const standardFontsDir = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts');
const standardFontDataUrl = fs.existsSync(standardFontsDir)
  ? `${pathToFileURL(standardFontsDir).href}/`
  : null;
if (standardFontDataUrl) {
  pdfjsLib.GlobalWorkerOptions.standardFontDataUrl = standardFontDataUrl;
}

const getDocumentParams = (data) => ({
  data,
  disableFontFace: false,
  useSystemFonts: true,
  // Node 20+ may define global OffscreenCanvas. pdf.js then decodes some images
  // (e.g. JPEG cover pages) to ImageBitmap via transferToImageBitmap(). node-canvas
  // drawImage() only accepts Image, Canvas, or Buffer — not Web ImageBitmap — which
  // throws "Image or Canvas expected" in paintInlineImageXObject. Always disable
  // offscreen/ImageBitmap decoding for server-side rendering.
  isOffscreenCanvasSupported: false,
  ...(standardFontDataUrl ? { standardFontDataUrl } : {}),
});

const {
  PDF_RENDER_SCALE,
  PDF_RENDER_MAX_EFFECTIVE_SCALE,
  PDF_RENDER_QUERY_DPR_MAX,
  PDF_RENDER_DEFAULT_FORMAT,
  PDF_RENDER_WEBP_QUALITY,
  PDF_RENDER_JPEG_QUALITY,
  PDF_RENDER_RESPONSE_CACHE_MAX_AGE_SEC,
} = require('../utils/constants');
const objectStorage = require('./objectStorageService');

function clampQueryDpr(raw) {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const x = parseFloat(String(v ?? ''), 10);
  if (!Number.isFinite(x) || x < 1) return 1;
  return Math.min(x, PDF_RENDER_QUERY_DPR_MAX);
}

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const RENDER_DIR = path.join(UPLOAD_DIR, 'renders');

// Ensure render directory exists
if (!fs.existsSync(RENDER_DIR)) {
  fs.mkdirSync(RENDER_DIR, { recursive: true });
}

const FORMAT_CONTENT_TYPE = {
  png: 'image/png',
  webp: 'image/webp',
  jpeg: 'image/jpeg',
};

function normalizeRenderFormat(raw) {
  const x = String(raw || PDF_RENDER_DEFAULT_FORMAT || 'png').toLowerCase();
  if (x === 'jpg') return 'jpeg';
  if (x === 'png' || x === 'webp' || x === 'jpeg') return x;
  return 'png';
}

function getPdfVersionTag(pdfPath) {
  try {
    const stat = fs.statSync(path.resolve(pdfPath));
    return crypto
      .createHash('sha1')
      .update(`${path.resolve(pdfPath)}:${stat.size}:${stat.mtimeMs}`)
      .digest('hex')
      .slice(0, 10);
  } catch {
    return 'noversion';
  }
}

function encodeCanvasBuffer(canvas, format) {
  if (format === 'webp') {
    const q = Math.max(1, Math.min(100, PDF_RENDER_WEBP_QUALITY));
    try {
      const webp = canvas.toBuffer('image/webp', { quality: q / 100 });
      if (Buffer.isBuffer(webp) && webp.length > 0) return { buffer: webp, format: 'webp' };
    } catch {
      // Fall through to PNG when WebP encoder is unavailable on host.
    }
    const pngFallback = canvas.toBuffer('image/png');
    if (!Buffer.isBuffer(pngFallback) || pngFallback.length === 0) {
      throw new Error('Failed to encode rendered page buffer');
    }
    return { buffer: pngFallback, format: 'png' };
  }
  if (format === 'jpeg') {
    const q = Math.max(1, Math.min(100, PDF_RENDER_JPEG_QUALITY));
    const jpeg = canvas.toBuffer('image/jpeg', { quality: q / 100, progressive: true, chromaSubsampling: true });
    if (!Buffer.isBuffer(jpeg) || jpeg.length === 0) {
      throw new Error('Failed to encode rendered page buffer');
    }
    return { buffer: jpeg, format: 'jpeg' };
  }
  const png = canvas.toBuffer('image/png');
  if (!Buffer.isBuffer(png) || png.length === 0) {
    throw new Error('Failed to encode rendered page buffer');
  }
  return { buffer: png, format: 'png' };
}

/**
 * Render a single PDF page using pdf.js + node-canvas.
 * Caches rendered pages on disk for performance.
 * @param {string} pdfPath
 * @param {number} pageNumber
 * @param {string|object} bookId Mongo id or string (cache folder name)
 * @param {{ dpr?: number|string, format?: string, version?: string|number }} [options]
 */
const renderPage = async (pdfPath, pageNumber, bookId, options = {}) => {
  const dpr = clampQueryDpr(options.dpr);
  const format = normalizeRenderFormat(options.format);
  const versionTag = String(options.version || getPdfVersionTag(pdfPath));
  const scale = Math.min(PDF_RENDER_SCALE * dpr, PDF_RENDER_MAX_EFFECTIVE_SCALE);
  const scaleTag = Math.round(scale * 100);
  const cacheDir = path.join(RENDER_DIR, bookId.toString());
  const requestedExt = format === 'jpeg' ? 'jpg' : format;
  const requestedCacheName = `v-${versionTag}-page-${pageNumber}-${scaleTag}.${requestedExt}`;
  const requestedCachePath = path.join(cacheDir, requestedCacheName);
  const requestedStorageKey = `renders/${bookId.toString()}/${requestedCacheName}`;
  const contentType = FORMAT_CONTENT_TYPE[format] || FORMAT_CONTENT_TYPE.png;
  const cacheControl = `private, max-age=${Math.max(0, parseInt(PDF_RENDER_RESPONSE_CACHE_MAX_AGE_SEC, 10) || 0)}`;

  if (fs.existsSync(requestedCachePath)) {
    return { buffer: fs.readFileSync(requestedCachePath), contentType, cacheControl, format };
  }
  if (format === 'webp') {
    const pngCacheName = `v-${versionTag}-page-${pageNumber}-${scaleTag}.png`;
    const pngCachePath = path.join(cacheDir, pngCacheName);
    const pngStorageKey = `renders/${bookId.toString()}/${pngCacheName}`;
    if (fs.existsSync(pngCachePath)) {
      return { buffer: fs.readFileSync(pngCachePath), contentType: FORMAT_CONTENT_TYPE.png, cacheControl, format: 'png' };
    }
    if (await objectStorage.exists(pngStorageKey)) {
      const pngBuffer = await objectStorage.getBuffer(pngStorageKey);
      if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
      fs.writeFileSync(pngCachePath, pngBuffer);
      return { buffer: pngBuffer, contentType: FORMAT_CONTENT_TYPE.png, cacheControl, format: 'png' };
    }
  }
  if (await objectStorage.exists(requestedStorageKey)) {
    const buffer = await objectStorage.getBuffer(requestedStorageKey);
    if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(requestedCachePath, buffer);
    return { buffer, contentType, cacheControl, format };
  }

  const fullPath = path.resolve(pdfPath);
  const data = new Uint8Array(fs.readFileSync(fullPath));

  let doc;
  try {
    doc = await pdfjsLib.getDocument(getDocumentParams(data)).promise;

    if (pageNumber < 1 || pageNumber > doc.numPages) {
      throw new Error(`Page ${pageNumber} out of range. Book has ${doc.numPages} pages.`);
    }

    const page = await doc.getPage(pageNumber);
    const viewport = page.getViewport({ scale });

    const canvas = createCanvas(viewport.width, viewport.height);
    const context = canvas.getContext('2d');
    if ('quality' in context) context.quality = 'best';
    if ('patternQuality' in context) context.patternQuality = 'best';

    await page.render({
      canvasContext: context,
      viewport,
      intent: 'print',
      background: '#ffffff',
    }).promise;

    const encoded = encodeCanvasBuffer(canvas, format);
    const outBuffer = encoded.buffer;
    const outputFormat = encoded.format;
    const outputExt = outputFormat === 'jpeg' ? 'jpg' : outputFormat;
    const outputCacheName = `v-${versionTag}-page-${pageNumber}-${scaleTag}.${outputExt}`;
    const outputCachePath = path.join(cacheDir, outputCacheName);
    const outputStorageKey = `renders/${bookId.toString()}/${outputCacheName}`;
    const outputContentType = FORMAT_CONTENT_TYPE[outputFormat] || FORMAT_CONTENT_TYPE.png;

    // Cache to disk + object storage
    if (!fs.existsSync(cacheDir)) {
      fs.mkdirSync(cacheDir, { recursive: true });
    }
    fs.writeFileSync(outputCachePath, outBuffer);
    await objectStorage.putBuffer(outputStorageKey, outBuffer, { contentType: outputContentType, cacheControl });

    return { buffer: outBuffer, contentType: outputContentType, cacheControl, format: outputFormat };
  } finally {
    // Prevent resource leaks under load.
    if (doc && typeof doc.destroy === 'function') {
      try { doc.destroy(); } catch { /* ignore */ }
    }
  }
};

/**
 * Get total page count from a PDF file
 */
const getPageCount = async (pdfPath) => {
  const fullPath = path.resolve(pdfPath);
  const data = new Uint8Array(fs.readFileSync(fullPath));
  const doc = await pdfjsLib.getDocument(getDocumentParams(data)).promise;
  const count = doc.numPages;
  doc.destroy();
  return count;
};

/**
 * Clear cached renders for a book (call when PDF is replaced)
 */
const clearRenderCache = (bookId) => {
  const cacheDir = path.join(RENDER_DIR, bookId.toString());
  if (fs.existsSync(cacheDir)) {
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
  objectStorage.deletePrefix(`renders/${bookId.toString()}/`).catch(() => {});
};

module.exports = { renderPage, getPageCount, clearRenderCache };
