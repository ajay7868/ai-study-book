const fs = require('fs');
const path = require('path');
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
const Book = require('../models/Book');
const BookPageText = require('../models/BookPageText');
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

async function loadPdfDoc(pdfPath) {
  const fullPath = path.resolve(pdfPath);
  const data = new Uint8Array(fs.readFileSync(fullPath));
  return pdfjsLib.getDocument({ data }).promise;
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

  const doc = await loadPdfDoc(book.pdfFile);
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
      const book = await Book.findById(bookId).select('pdfFile totalPages language visibility university pdfVersion');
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

  const doc = await loadPdfDoc(book.pdfFile);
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

async function searchBookPages(book, query, maxPage, limit = PDF_TEXT_SEARCH_MAX_RESULTS) {
  const q = String(query || '').trim();
  if (!q) return [];
  const version = Number(book.pdfVersion || 1);
  const lim = Math.max(1, Math.min(100, parseInt(limit, 10) || PDF_TEXT_SEARCH_MAX_RESULTS));

  let rows = [];
  try {
    rows = await BookPageText.find(
      {
        book: book._id,
        bookVersion: version,
        pageNumber: { $lte: Math.max(1, Number(maxPage) || 1) },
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
      pageNumber: { $lte: Math.max(1, Number(maxPage) || 1) },
      text: { $regex: safe, $options: 'i' },
    })
      .sort({ pageNumber: 1 })
      .limit(lim)
      .lean();
  }

  return rows.map((row) => ({
    pageNumber: row.pageNumber,
    snippet: makeSnippet(row.text, q),
    score: row.score || 0,
  }));
}

module.exports = {
  indexBookText,
  scheduleBookTextIndex,
  getPageText,
  searchBookPages,
};
