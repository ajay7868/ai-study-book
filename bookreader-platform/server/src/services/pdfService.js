const fs = require('fs');
const path = require('path');
const { createCanvas, DOMMatrix: CanvasDOMMatrix } = require('canvas');

// Polyfill browser globals that pdfjs-dist expects in Node.js
if (typeof globalThis.DOMMatrix === 'undefined') {
  globalThis.DOMMatrix = CanvasDOMMatrix;
}
if (typeof globalThis.Path2D === 'undefined') {
  const { Path2D } = require('canvas');
  globalThis.Path2D = Path2D;
}
if (typeof globalThis.ImageData === 'undefined') {
  const { ImageData } = require('canvas');
  globalThis.ImageData = ImageData;
}

// Use pdfjs-dist v3 legacy build (CommonJS, Node.js compatible)
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');

// Configure standard fonts path so pdfjs can render Helvetica, Times, Courier, etc.
const standardFontsDir = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts');
if (fs.existsSync(standardFontsDir)) {
  pdfjsLib.GlobalWorkerOptions.standardFontDataUrl = standardFontsDir + '/';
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
 */
const renderPage = async (pdfPath, pageNumber, bookId) => {
  // Check cache first
  const cacheDir = path.join(RENDER_DIR, bookId.toString());
  const cachePath = path.join(cacheDir, `page-${pageNumber}.png`);

  if (fs.existsSync(cachePath)) {
    return fs.readFileSync(cachePath);
  }

  const fullPath = path.resolve(pdfPath);
  const data = new Uint8Array(fs.readFileSync(fullPath));

  let doc;
  try {
    doc = await pdfjsLib.getDocument({
      data,
      useSystemFonts: true,
      standardFontDataUrl: standardFontsDir + '/',
    }).promise;

    if (pageNumber < 1 || pageNumber > doc.numPages) {
      throw new Error(`Page ${pageNumber} out of range. Book has ${doc.numPages} pages.`);
    }

    const page = await doc.getPage(pageNumber);
    const scale = 2.0; // High DPI rendering
    const viewport = page.getViewport({ scale });

    const canvas = createCanvas(viewport.width, viewport.height);
    const context = canvas.getContext('2d');

    await page.render({
      canvasContext: context,
      viewport,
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
  const doc = await pdfjsLib.getDocument({ data }).promise;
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
