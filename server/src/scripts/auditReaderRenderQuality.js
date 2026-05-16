/* eslint-disable no-console */
require('dotenv').config();
const mongoose = require('mongoose');
const Book = require('../models/Book');
const connectDB = require('../config/db');
const { renderPage } = require('../services/pdfService');

async function run() {
  await connectDB();
  const target = process.argv[2];
  if (!target) {
    throw new Error('Usage: node src/scripts/auditReaderRenderQuality.js <bookId|slug>');
  }

  const filter = /^[0-9a-fA-F]{24}$/.test(target) ? { _id: target } : { slug: target };
  const book = await Book.findOne(filter).select('title slug totalPages pdfFile pdfVersion');
  if (!book) throw new Error('Book not found');
  if (!book.totalPages) throw new Error('Book has zero pages');

  const tests = [
    { dpr: 1, fmt: 'png' },
    { dpr: 1, fmt: 'webp' },
    { dpr: 2, fmt: 'webp' },
    { dpr: 2.25, fmt: 'webp' },
  ];

  console.log(`\nReader render audit for "${book.title}" (${book.slug})`);
  console.log(`Pages: ${book.totalPages}, version: ${book.pdfVersion || 1}\n`);

  for (const t of tests) {
    const out = await renderPage(book.pdfFile, 1, book._id, {
      dpr: t.dpr,
      format: t.fmt,
      version: book.pdfVersion || 1,
    });
    const kb = Math.round((out.buffer.length / 1024) * 100) / 100;
    console.log(`dpr=${t.dpr} fmt=${t.fmt} size=${kb}KB contentType=${out.contentType}`);
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[audit] failed:', err.message);
  try { await mongoose.disconnect(); } catch { /* noop */ }
  process.exit(1);
});
