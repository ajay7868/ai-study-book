/**
 * Fix Script: Re-generates all seeded book PDFs with embedded fonts
 * so pdfjs-dist can render them correctly on the server.
 *
 * Usage: node src/scripts/fixBookPdfs.js
 */

const { connectForScript, disconnectScript } = require('./scriptMongo');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const Book = require('../models/Book');

const BOOKS_DIR = path.join(process.env.UPLOAD_DIR || './uploads', 'books');
const RENDERS_DIR = path.join(process.env.UPLOAD_DIR || './uploads', 'renders');

// Download file helper
function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const c = url.startsWith('https') ? https : http;
    const f = fs.createWriteStream(dest);
    c.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        f.close();
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        const c2 = res.headers.location.startsWith('https') ? https : http;
        const f2 = fs.createWriteStream(dest);
        c2.get(res.headers.location, (r2) => { r2.pipe(f2); f2.on('finish', () => { f2.close(); resolve(); }); }).on('error', reject);
        return;
      }
      if (res.statusCode !== 200) { f.close(); if (fs.existsSync(dest)) fs.unlinkSync(dest); reject(new Error(`HTTP ${res.statusCode}`)); return; }
      res.pipe(f);
      f.on('finish', () => { f.close(); resolve(); });
    }).on('error', (e) => { f.close(); if (fs.existsSync(dest)) fs.unlinkSync(dest); reject(e); });
  });
}

// Download a TTF font for embedding
async function getFont() {
  const fontPath = path.join(BOOKS_DIR, '_NotoSans-Regular.ttf');
  if (fs.existsSync(fontPath)) return fontPath;

  console.log('Downloading Noto Sans font for embedding...');
  // Google Fonts open source font
  await downloadFile(
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosans/NotoSans%5Bwdth%2Cwght%5D.ttf',
    fontPath
  );
  console.log('Font downloaded.');
  return fontPath;
}

// URL map for re-downloading text
const URL_MAP = {
  'pride-and-prejudice': 'https://www.gutenberg.org/files/1342/1342-0.txt',
  'a-tale-of-two-cities': 'https://www.gutenberg.org/files/98/98-0.txt',
  'the-great-gatsby': 'https://www.gutenberg.org/files/64317/64317-0.txt',
  'moby-dick': 'https://www.gutenberg.org/files/2701/2701-0.txt',
  'frankenstein': 'https://www.gutenberg.org/files/84/84-0.txt',
  'dracula': 'https://www.gutenberg.org/files/345/345-0.txt',
  'adventures-of-huckleberry-finn': 'https://www.gutenberg.org/files/76/76-0.txt',
  'jane-eyre': 'https://www.gutenberg.org/files/1260/1260-0.txt',
  'the-adventures-of-sherlock-holmes': 'https://www.gutenberg.org/files/1661/1661-0.txt',
  'the-war-of-the-worlds': 'https://www.gutenberg.org/files/36/36-0.txt',
  'alice-in-wonderland': 'https://www.gutenberg.org/files/11/11-0.txt',
  'the-jungle-book': 'https://www.gutenberg.org/files/236/236-0.txt',
  'heart-of-darkness': 'https://www.gutenberg.org/files/219/219-0.txt',
  'treasure-island': 'https://www.gutenberg.org/files/120/120-0.txt',
  'the-picture-of-dorian-gray': 'https://www.gutenberg.org/files/174/174-0.txt',
  'crime-and-punishment': 'https://www.gutenberg.org/files/2554/2554-0.txt',
  'the-metamorphosis': 'https://www.gutenberg.org/files/5200/5200-0.txt',
};

async function createPdfWithEmbeddedFont(text, outputPath, title, author, fontPath) {
  const PDFDocument = require('pdfkit');
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 60, bottom: 60, left: 50, right: 50 },
      info: { Title: title, Author: author },
    });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    // Register and use the embedded font
    doc.registerFont('MainFont', fontPath);

    // Title page
    doc.font('MainFont').fontSize(26).fillColor('#1a1a2e').text(title, { align: 'center' });
    doc.moveDown(0.8);
    doc.fontSize(14).fillColor('#666').text(`by ${author}`, { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(9).fillColor('#aaa').text('Available free on StudyPathShala', { align: 'center' });
    doc.addPage();

    // Content
    const lines = text.split('\n').filter((l) => l.trim());
    doc.font('MainFont').fontSize(11).fillColor('#222');
    let count = 0;

    for (const line of lines) {
      if (count > 5000) break;
      const t = line.trim();
      if (!t) continue;

      if (t === t.toUpperCase() && t.length < 60 && t.length > 3) {
        doc.moveDown(0.5);
        doc.fontSize(13).text(t);
        doc.fontSize(11);
        doc.moveDown(0.3);
      } else {
        doc.text(t, { lineGap: 2.5 });
      }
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

  // Get all seeded books (free books with our PDF naming)
  const books = await Book.find({ isFree: true, isPublished: true });
  console.log(`Found ${books.length} free books to fix\n`);

  // Clear render cache
  if (fs.existsSync(RENDERS_DIR)) {
    fs.rmSync(RENDERS_DIR, { recursive: true, force: true });
    fs.mkdirSync(RENDERS_DIR, { recursive: true });
    console.log('Render cache cleared\n');
  }

  let fixed = 0, skipped = 0, failed = 0;

  for (let i = 0; i < books.length; i++) {
    const book = books[i];
    const pdfPath = path.resolve(book.pdfFile);
    const progress = `[${i + 1}/${books.length}]`;

    // Skip non-seeded books (UUID filenames from manual upload)
    const filename = path.basename(pdfPath, '.pdf');
    if (/^[0-9a-f]{8}-/.test(filename)) {
      console.log(`  ${progress} [skip] "${book.title}" (manual upload)`);
      skipped++;
      continue;
    }

    // Find URL for this book
    const url = URL_MAP[filename];
    if (!url) {
      // Try to read existing PDF and re-create with embedded font
      // For books without URL, we just skip
      console.log(`  ${progress} [skip] "${book.title}" (no URL mapping)`);
      skipped++;
      continue;
    }

    const txtPath = pdfPath.replace('.pdf', '.txt');

    try {
      console.log(`  ${progress} Re-downloading "${book.title}"...`);
      await downloadFile(url, txtPath);
      const text = fs.readFileSync(txtPath, 'utf-8');
      if (text.length < 500) { console.log(`  ${progress} [fail] Too short`); failed++; continue; }

      console.log(`  ${progress} Re-creating PDF with embedded font...`);
      // Delete old PDF
      if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
      await createPdfWithEmbeddedFont(text, pdfPath, book.title, book.author, fontPath);
      if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath);

      // Update page count
      try {
        const pages = await getPageCount(pdfPath);
        book.totalPages = pages;
        book.previewPages = Math.min(10, Math.ceil(pages * 0.1));
        await book.save();
        console.log(`  ${progress} [done] "${book.title}" (${pages}p)`);
      } catch {
        console.log(`  ${progress} [done] "${book.title}" (page count unchanged)`);
      }

      fixed++;
    } catch (err) {
      console.log(`  ${progress} [fail] "${book.title}": ${err.message}`);
      failed++;
      if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath);
    }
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
  console.error('Fatal:', e.message);
  try {
    await disconnectScript();
  } catch (_) {
    /* ignore */
  }
  process.exit(1);
});
