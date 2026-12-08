/**
 * Fix ALL seeded PDFs by extracting text from existing PDFs and re-creating with embedded font.
 * No download needed - reads from existing PDFs.
 *
 * Usage: node src/scripts/fixAllPdfs.js
 */

const { connectForScript, disconnectScript } = require('./scriptMongo');
const fs = require('fs');
const path = require('path');
const https = require('https');
const Book = require('../models/Book');

const BOOKS_DIR = path.join(process.env.UPLOAD_DIR || './uploads', 'books');
const RENDERS_DIR = path.join(process.env.UPLOAD_DIR || './uploads', 'renders');

async function getFont() {
  const fontPath = path.join(BOOKS_DIR, '_NotoSans-Regular.ttf');
  if (fs.existsSync(fontPath)) return fontPath;
  console.log('Downloading Noto Sans font...');
  await new Promise((resolve, reject) => {
    const f = fs.createWriteStream(fontPath);
    https.get('https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosans/NotoSans%5Bwdth%2Cwght%5D.ttf', (res) => {
      if (res.statusCode !== 200) { f.close(); reject(new Error('Font download failed')); return; }
      res.pipe(f); f.on('finish', () => { f.close(); resolve(); });
    }).on('error', reject);
  });
  return fontPath;
}

async function extractTextFromPdf(pdfPath) {
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
  let fullText = '';
  // Skip page 1 (title page) and extract from page 2 onwards
  const startPage = doc.numPages > 1 ? 2 : 1;
  for (let i = startPage; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const pageText = tc.items.map((item) => item.str).join(' ');
    fullText += pageText + '\n';
  }
  doc.destroy();
  return fullText;
}

async function createPdfWithFont(text, outputPath, title, author, fontPath) {
  const PDFDocument = require('pdfkit');
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 60, bottom: 60, left: 50, right: 50 },
      info: { Title: title, Author: author },
    });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);
    doc.registerFont('Main', fontPath);

    // Title page
    doc.font('Main').fontSize(26).fillColor('#1a1a2e').text(title, { align: 'center' });
    doc.moveDown(0.8);
    doc.fontSize(14).fillColor('#666').text(`by ${author}`, { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(9).fillColor('#aaa').text('StudyPathShala', { align: 'center' });
    doc.addPage();

    // Content
    doc.font('Main').fontSize(11).fillColor('#222');
    // Split by sentences/newlines
    const chunks = text.split(/\n/).filter((l) => l.trim());
    let count = 0;
    for (const chunk of chunks) {
      if (count > 6000) break;
      const t = chunk.trim();
      if (!t) continue;
      doc.text(t, { lineGap: 2.5 });
      count++;
      if (doc.y > 710) doc.addPage();
    }

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

async function getPageCount(pdfPath) {
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const d = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
  const c = d.numPages;
  d.destroy();
  return c;
}

async function main() {
  await connectForScript();

  const fontPath = await getFont();

  // Clear all render cache
  if (fs.existsSync(RENDERS_DIR)) {
    fs.rmSync(RENDERS_DIR, { recursive: true, force: true });
    fs.mkdirSync(RENDERS_DIR, { recursive: true });
    console.log('Render cache cleared\n');
  }

  const books = await Book.find({ isFree: true, isPublished: true });
  console.log(`Processing ${books.length} books...\n`);

  let fixed = 0, skipped = 0, failed = 0;

  for (let i = 0; i < books.length; i++) {
    const book = books[i];
    const pdfPath = path.resolve(book.pdfFile);
    const progress = `[${i + 1}/${books.length}]`;

    // Skip manual uploads (UUID names)
    const filename = path.basename(pdfPath, '.pdf');
    if (/^[0-9a-f]{8}-/.test(filename)) {
      console.log(`  ${progress} [skip] "${book.title}" (manual upload)`);
      skipped++;
      continue;
    }

    if (!fs.existsSync(pdfPath)) {
      console.log(`  ${progress} [skip] "${book.title}" (file missing)`);
      skipped++;
      continue;
    }

    try {
      // Extract text from existing PDF
      console.log(`  ${progress} Extracting text from "${book.title}"...`);
      const text = await extractTextFromPdf(pdfPath);

      if (text.trim().length < 100) {
        console.log(`  ${progress} [skip] "${book.title}" (no extractable text)`);
        skipped++;
        continue;
      }

      // Recreate PDF with embedded font
      const tmpPath = pdfPath + '.tmp';
      await createPdfWithFont(text, tmpPath, book.title, book.author, fontPath);

      // Replace original
      fs.unlinkSync(pdfPath);
      fs.renameSync(tmpPath, pdfPath);

      // Update page count
      const pages = await getPageCount(pdfPath);
      book.totalPages = pages;
      book.previewPages = Math.min(10, Math.ceil(pages * 0.1));
      await book.save();

      console.log(`  ${progress} [done] "${book.title}" (${pages}p)`);
      fixed++;
    } catch (err) {
      console.log(`  ${progress} [fail] "${book.title}": ${err.message}`);
      failed++;
    }
  }

  // Test render
  console.log('\n--- Testing render ---');
  try {
    const testBook = await Book.findOne({ isFree: true, title: 'Pride and Prejudice' });
    if (testBook) {
      const { renderPage } = require('../services/pdfService');
      const rendered = await renderPage(testBook.pdfFile, 2, 'render-test');
      const size = rendered?.buffer?.length || 0;
      console.log(`  Test render: ${size} bytes (page 2 of Pride and Prejudice)`);
      console.log(`  ${size > 15000 ? 'PASS - content visible' : 'WARN - might still be blank'}`);
    }
  } catch (e) {
    console.log('  Test render failed:', e.message);
  }

  console.log(`\n--- Summary ---`);
  console.log(`  Fixed: ${fixed}`);
  console.log(`  Skipped: ${skipped}`);
  console.log(`  Failed: ${failed}`);
  console.log('Done!');
  await disconnectScript();
  process.exit(0);
}

main().catch(async (e) => {
  console.error('Fatal:', e);
  try {
    await disconnectScript();
  } catch (_) {
    /* ignore */
  }
  process.exit(1);
});
