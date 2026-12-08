const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
const { readPdfBytes } = require('./pdfService');
const Book = require('../models/Book');
const BookPageText = require('../models/BookPageText');
const ApiError = require('../utils/ApiError');
const { PDF_RENDER_INDEX_ON_UPLOAD, PDF_TEXT_SEARCH_MAX_RESULTS } = require('../utils/constants');
const logger = require('../config/logger');

function normalizeWhitespace(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function makeSnippet(text, query) {
  const clean = normalizeWhitespace(text);
  if (!clean) return '';
  const q = String(query || '').trim();
  if (!q) return clean.slice(0, 220);
  const lower = clean.toLowerCase();
  const idx = lower.indexOf(q.toLowerCase());
  if (idx < 0) return clean.slice(0, 220);
  const start = Math.max(0, idx - 80);
  const end = Math.min(clean.length, idx + q.length + 80);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < clean.length ? '...' : '';
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

/** @param {{ pdfFile?: string, pdfStorageKey?: string }} book */
async function loadPdfDoc(book) {
  let data;
  try {
    data = new Uint8Array(await readPdfBytes(book));
  } catch (error) {
    if (error?.statusCode === 404 || error?.code === 'ENOENT') throw new ApiError(404, 'This book file is unavailable');
    throw error;
  }
  return pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
}

async function extractPageTextFromDoc(doc, pageNumber) {
  const page = await doc.getPage(pageNumber);
  const textContent = await page.getTextContent();
  return normalizeWhitespace(textContent.items.map((item) => item.str).join(' '));
}

async function indexBookText(book, opts = {}) {
  if (!book?.pdfFile || !book?.totalPages) return { indexed: 0 };
  const version = Number(book.pdfVersion || 1);
  const force = !!opts.force;

  if (!force) {
    const existingCount = await BookPageText.countDocuments({ book: book._id, bookVersion: version });
    if (existingCount >= book.totalPages) return { indexed: existingCount, skipped: true };
  }

  const doc = await loadPdfDoc(book);
  try {
    await BookPageText.deleteMany({ book: book._id, bookVersion: version });
    const docs = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const text = await extractPageTextFromDoc(doc, p);
      docs.push({
        book: book._id,
        bookVersion: version,
        pageNumber: p,
        text,
        language: book.language || 'en',
        visibility: book.visibility || 'public_paid',
        university: book.university || null,
      });
    }
    if (docs.length) await BookPageText.insertMany(docs, { ordered: false });
    return { indexed: docs.length };
  } finally {
    try { doc.destroy(); } catch { /* ignore */ }
  }
}

function scheduleBookTextIndex(bookId, opts = {}) {
  if (!PDF_RENDER_INDEX_ON_UPLOAD) return;
  setImmediate(async () => {
    try {
      const book = await Book.findById(bookId).select('pdfFile pdfStorageKey totalPages language visibility university pdfVersion');
      if (!book) return;
      await indexBookText(book, opts);
    } catch (error) {
      logger.warn('book text indexing failed', { bookId: String(bookId), error: error?.message || String(error) });
    }
  });
}

async function getPageText(book, pageNumber) {
  const version = Number(book.pdfVersion || 1);
  let row = await BookPageText.findOne({ book: book._id, bookVersion: version, pageNumber }).lean();
  if (row) return row.text || '';

  const doc = await loadPdfDoc(book);
  try {
    if (pageNumber < 1 || pageNumber > doc.numPages) return '';
    const text = await extractPageTextFromDoc(doc, pageNumber);
    await BookPageText.updateOne(
      { book: book._id, bookVersion: version, pageNumber },
      {
        $set: {
          text,
          language: book.language || 'en',
          visibility: book.visibility || 'public_paid',
          university: book.university || null,
        },
      },
      { upsert: true }
    );
    return text;
  } finally {
    try { doc.destroy(); } catch { /* ignore */ }
  }
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function textItemBox(item, viewport) {
  if (!item?.str) return null;
  const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
  const fontHeight = Math.hypot(tx[2], tx[3]);
  if (!fontHeight || !viewport.width || !viewport.height) return null;
  const fontAscent = fontHeight * 0.8;
  const angle = Math.atan2(tx[1], tx[0]);
  const left = angle === 0 ? tx[4] : tx[4] + fontAscent * Math.sin(angle);
  const top = angle === 0 ? tx[5] - fontAscent : tx[5] - fontAscent * Math.cos(angle);
  const width = item.width || fontHeight * Math.max(item.str.length, 1) * 0.5;
  return {
    str: item.str,
    x: round4(Math.min(1, Math.max(0, left / viewport.width))),
    y: round4(Math.min(1, Math.max(0, top / viewport.height))),
    w: round4(Math.max(width / viewport.width, 0.001)),
    h: round4(Math.max(fontHeight / viewport.height, 0.001)),
  };
}

async function extractPageTextItems(doc, pageNumber) {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();
  return (textContent.items || []).map((item) => textItemBox(item, viewport)).filter(Boolean);
}

async function outlineChapters(doc) {
  const outline = await doc.getOutline();
  if (!outline?.length) return [];
  const chapters = [];
  const walk = async (nodes) => {
    for (const node of nodes || []) {
      let startPage = null;
      try {
        let dest = node.dest;
        if (typeof dest === 'string') dest = await doc.getDestination(dest);
        if (Array.isArray(dest) && dest[0]) startPage = (await doc.getPageIndex(dest[0])) + 1;
      } catch {
        startPage = null;
      }
      const title = String(node.title || '').trim();
      if (title && startPage >= 1) chapters.push({ title: title.slice(0, 200), startPage });
      if (node.items?.length) await walk(node.items);
    }
  };
  await walk(outline);
  return chapters;
}

async function getBookChapters(book) {
  if (book.chaptersReady) {
    return (book.chapters || []).map((chapter) => ({
      title: chapter.title,
      startPage: chapter.startPage,
    }));
  }
  const doc = await loadPdfDoc(book);
  let chapters = [];
  try {
    chapters = await outlineChapters(doc);
  } finally {
    try { doc.destroy(); } catch { /* ignore */ }
  }
  const lastPage = Math.max(1, Number(book.totalPages) || 1);
  chapters = chapters.filter((chapter) => chapter.startPage <= lastPage);
  await Book.updateOne({ _id: book._id }, { $set: { chapters, chaptersReady: true } });
  return chapters;
}

async function getPageTextItems(book, pageNumber) {
  const version = Number(book.pdfVersion || 1);
  const row = await BookPageText.findOne({ book: book._id, bookVersion: version, pageNumber }).lean();
  if (row?.textItemsReady) return row.textItems || [];

  const doc = await loadPdfDoc(book);
  try {
    if (pageNumber < 1 || pageNumber > doc.numPages) return [];
    const textItems = await extractPageTextItems(doc, pageNumber);
    await BookPageText.updateOne(
      { book: book._id, bookVersion: version, pageNumber },
      {
        $set: {
          textItems,
          textItemsReady: true,
          text: row?.text || normalizeWhitespace(textItems.map((item) => item.str).join(' ')),
          language: book.language || 'en',
          visibility: book.visibility || 'public_paid',
          university: book.university || null,
        },
      },
      { upsert: true }
    );
    return textItems;
  } finally {
    try { doc.destroy(); } catch { /* ignore */ }
  }
}

function headingResults(chapters, query, openUntil) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return [];
  const hits = [];
  for (const chapter of chapters || []) {
    const title = String(chapter.title || '').trim();
    if (!title.toLowerCase().includes(needle)) continue;
    const pageNumber = Number(chapter.startPage);
    if (!Number.isInteger(pageNumber) || pageNumber < 1) continue;
    if (pageNumber > openUntil) hits.push({ pageNumber, locked: true });
    else hits.push({ pageNumber, snippet: title.slice(0, 180), locked: false, score: 1 });
  }
  return hits;
}

async function searchBookPages(book, query, accessiblePages, limit = PDF_TEXT_SEARCH_MAX_RESULTS) {
  const q = String(query || '').trim();
  if (!q) return [];
  const version = Number(book.pdfVersion || 1);
  const lim = Math.max(1, Math.min(100, parseInt(limit, 10) || PDF_TEXT_SEARCH_MAX_RESULTS));
  const maxPage = Math.max(1, Number(book.totalPages) || 1);
  const openUntil = Math.max(0, Number(accessiblePages) || 0);

  let rows = [];
  try {
    rows = await BookPageText.find(
      {
        book: book._id,
        bookVersion: version,
        pageNumber: { $lte: maxPage },
        $text: { $search: q },
      },
      { score: { $meta: 'textScore' }, pageNumber: 1, text: 1 }
    )
      .sort({ score: { $meta: 'textScore' }, pageNumber: 1 })
      .limit(lim)
      .lean();
  } catch {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rows = await BookPageText.find({
      book: book._id,
      bookVersion: version,
      pageNumber: { $lte: maxPage },
      text: { $regex: safe, $options: 'i' },
    })
      .sort({ pageNumber: 1 })
      .limit(lim)
      .lean();
  }

  const textHits = rows.map((row) => {
    if (row.pageNumber > openUntil) return { pageNumber: row.pageNumber, locked: true };
    return {
      pageNumber: row.pageNumber,
      snippet: makeSnippet(row.text, q),
      locked: false,
      score: row.score || 0,
    };
  });

  let chapters = book.chaptersReady ? (book.chapters || []) : [];
  if (!book.chaptersReady && book.pdfFile) {
    try {
      chapters = await getBookChapters(book);
    } catch {
      chapters = [];
    }
  }
  const headings = headingResults(chapters, q, openUntil);
  const seen = new Set(headings.map((hit) => hit.pageNumber));
  return [...headings, ...textHits.filter((hit) => !seen.has(hit.pageNumber))].slice(0, lim);
}

module.exports = {
  indexBookText,
  scheduleBookTextIndex,
  getPageText,
  getPageTextItems,
  getBookChapters,
  searchBookPages,
};
