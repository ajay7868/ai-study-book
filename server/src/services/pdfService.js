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

// ─── Global polyfills — must ALL be set BEFORE requiring pdfjs-dist ────────────
// pdfjs captures globalThis references at require() time.

// canvas polyfills: always unconditionally override so a previously-loaded
// non-canvas Image / ImageData won't slip past the `typeof === undefined` guard.
globalThis.DOMMatrix = CanvasDOMMatrix;
globalThis.Path2D = CanvasPath2D;
globalThis.ImageData = CanvasImageData;
globalThis.Image = CanvasImage;

// Disable ImageBitmap / OffscreenCanvas — node-canvas drawImage() rejects them.
globalThis.createImageBitmap = undefined;
globalThis.OffscreenCanvas = undefined;

// Node 18+ native fetch does NOT support file:// URLs.
// pdfjs uses fetch to load standard_fonts/*.ttf / *.pfb from the local file system.
// We intercept file:// requests and serve them with fs.readFileSync; all other URLs
// go through the real fetch so network CDN/cMap requests still work.
if (typeof globalThis.fetch === 'function' && !globalThis.__pdfFetchPatched) {
  const _realFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async function pdfFileFetch(input, init) {
    const url = typeof input === 'string' ? input
      : (input instanceof URL ? input.href : (input && input.url) || String(input));
    if (url.startsWith('file://')) {
      try {
        const filePath = decodeURIComponent(new URL(url).pathname);
        const data = fs.readFileSync(filePath);
        return new Response(data, { status: 200, headers: { 'Content-Type': 'application/octet-stream' } });
      } catch (err) {
        return new Response(null, { status: 404, statusText: err.message });
      }
    }
    return _realFetch(input, init);
  };
  globalThis.__pdfFetchPatched = true;
}

// Use pdfjs-dist v3 legacy build (CommonJS, Node.js compatible)
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');

/**
 * Canvas factory for pdfjs running in Node.js.
 * pdfjs creates intermediate canvases when rendering inline images, type-3 fonts,
 * and other sub-operations. Without this factory it falls back to
 * `document.createElement('canvas')` which doesn't exist in Node — causing
 * "Image or Canvas expected" errors in drawImageAtIntegerCoords.
 */
class NodeCanvasFactory {
  create(width, height) {
    const canvas = createCanvas(Math.ceil(width), Math.ceil(height));
    return { canvas, context: canvas.getContext('2d') };
  }

  reset(canvasAndContext, width, height) {
    canvasAndContext.canvas.width = Math.ceil(width);
    canvasAndContext.canvas.height = Math.ceil(height);
  }

  destroy(canvasAndContext) {
    // Eagerly release memory — important under heavy concurrent load.
    canvasAndContext.canvas.width = 0;
    canvasAndContext.canvas.height = 0;
    canvasAndContext.canvas = null;
    canvasAndContext.context = null;
  }
}

const pdfjsDistBase = path.dirname(require.resolve('pdfjs-dist/package.json'));

// CMap files — map character codes → glyph IDs for Type0/CIDFont embedded fonts.
// Without cMapUrl every character in a CID-keyed font renders as a solid box.
const cmapsDir = path.join(pdfjsDistBase, 'cmaps');
const cMapUrl = fs.existsSync(cmapsDir)
  ? `${pathToFileURL(cmapsDir).href}/`
  : null;

// Standard 14 fonts directory (Liberation + Foxit PFB fallbacks).
const standardFontsDir = path.join(pdfjsDistBase, 'standard_fonts');
const standardFontDataUrl = fs.existsSync(standardFontsDir)
  ? `${pathToFileURL(standardFontsDir).href}/`
  : null;
if (standardFontDataUrl) {
  pdfjsLib.GlobalWorkerOptions.standardFontDataUrl = standardFontDataUrl;
}

const getDocumentParams = (data) => ({
  data,
  // cMapUrl + cMapPacked: resolve CID character-code → glyph mapping.
  // Critical — without this, virtually all typeset PDF textbooks render text as boxes.
  ...(cMapUrl ? { cMapUrl, cMapPacked: true } : {}),
  // standardFontDataUrl: substitute built-in font names (Helvetica, Times, etc.)
  ...(standardFontDataUrl ? { standardFontDataUrl } : {}),
  // disableFontFace: TRUE — do NOT attempt to load embedded font face programs.
  // In Node.js, pdfjs sets context.font to the embedded font name, but node-canvas
  // has no way to register those dynamic font programs, so it fills every glyph
  // bounding box with a solid black rectangle instead of drawing the character.
  // With disableFontFace=true, pdfjs uses built-in glyph paths + standard font
  // substitutes (Liberation/Foxit via standardFontDataUrl) → readable text.
  disableFontFace: true,
  useSystemFonts: false,
  // Disable ImageBitmap/OffscreenCanvas decoding — incompatible with node-canvas drawImage.
  isOffscreenCanvasSupported: false,
  // NodeCanvasFactory — allows pdfjs to create intermediate canvases in Node.js
  // (inline images, type-3 fonts, etc.) without calling document.createElement.
  canvasFactory: new NodeCanvasFactory(),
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
      canvasFactory: new NodeCanvasFactory(),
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
