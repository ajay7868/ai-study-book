const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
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
  ...(standardFontDataUrl ? { standardFontDataUrl } : {}),
});

const {
  PDF_RENDER_SCALE,
  PDF_RENDER_MAX_EFFECTIVE_SCALE,
  PDF_RENDER_QUERY_DPR_MAX,
} = require('../utils/constants');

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

/**
 * Render a single PDF page to PNG using pdf.js + node-canvas.
 * Caches rendered pages on disk for performance.
 * @param {string} pdfPath
 * @param {number} pageNumber
 * @param {string|object} bookId Mongo id or string (cache folder name)
 * @param {{ dpr?: number|string }} [options] Client devicePixelRatio (capped) for sharper HiDPI bitmaps.
 */
const renderPage = async (pdfPath, pageNumber, bookId, options = {}) => {
  const dpr = clampQueryDpr(options.dpr);
  const scale = Math.min(PDF_RENDER_SCALE * dpr, PDF_RENDER_MAX_EFFECTIVE_SCALE);
  const scaleTag = Math.round(scale * 100);
  const cacheDir = path.join(RENDER_DIR, bookId.toString());
  const cachePath = path.join(cacheDir, `page-${pageNumber}-${scaleTag}.png`);

  if (fs.existsSync(cachePath)) {
    return fs.readFileSync(cachePath);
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

    const pngBuffer = canvas.toBuffer('image/png');

    // Cache to disk
    if (!fs.existsSync(cacheDir)) {
      fs.mkdirSync(cacheDir, { recursive: true });
    }
    fs.writeFileSync(cachePath, pngBuffer);

    return pngBuffer;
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
};

module.exports = { renderPage, getPageCount, clearRenderCache };
