/**
 * Sync a small set of openly licensed / official free textbook PDFs into the local catalog.
 * Safe to re-run: upserts by stable slug and skips a download when the PDF is already on disk.
 *
 * Usage (from server/): npm run books:sync
 *
 * Sources are limited to official NCERT chapter PDFs on ncert.nic.in and public
 * OpenStax asset URLs. Full textbooks over 25MB are logged and not downloaded.
 */

const { connectForScript, disconnectScript } = require('./scriptMongo');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const Category = require('../models/Category');
const Book = require('../models/Book');

const SERVER_ROOT = path.join(__dirname, '..', '..');
const MAX_BYTES = 25 * 1024 * 1024;
const USER_AGENT = 'Mozilla/5.0 (compatible; StudyPathShala-books-sync/1.0; educational)';
const LICENSE_NCERT = 'NCERT free government textbook';

const uploadRoot = process.env.UPLOAD_DIR
  ? (path.isAbsolute(process.env.UPLOAD_DIR)
    ? process.env.UPLOAD_DIR
    : path.resolve(SERVER_ROOT, process.env.UPLOAD_DIR))
  : path.join(SERVER_ROOT, 'uploads');
const BOOKS_DIR = path.join(uploadRoot, 'books');

const SUBJECT_ALIASES = {
  Physics: ['physics'],
  Chemistry: ['chemistry'],
  Mathematics: ['mathematics', 'maths', 'math'],
};

const BOOKS = [
  {
    slug: 'sync-ncert-keph101',
    title: 'Physical World (Class 11 Physics)',
    author: 'NCERT',
    subject: 'Physics',
    url: 'https://ncert.nic.in/textbook/pdf/keph101.pdf',
    license: LICENSE_NCERT,
    blurb: 'Class 11 Physics, Chapter 1 (Physical World). Official free NCERT chapter PDF.',
  },
  {
    slug: 'sync-ncert-keph102',
    title: 'Units and Measurements (Class 11 Physics)',
    author: 'NCERT',
    subject: 'Physics',
    url: 'https://ncert.nic.in/textbook/pdf/keph102.pdf',
    license: LICENSE_NCERT,
    blurb: 'Class 11 Physics, Chapter 2 (Units and Measurements). Official free NCERT chapter PDF.',
  },
  {
    slug: 'sync-ncert-kech101',
    title: 'Some Basic Concepts of Chemistry (Class 11)',
    author: 'NCERT',
    subject: 'Chemistry',
    url: 'https://ncert.nic.in/textbook/pdf/kech101.pdf',
    license: LICENSE_NCERT,
    blurb: 'Class 11 Chemistry, Chapter 1 (Some Basic Concepts of Chemistry). Official free NCERT chapter PDF.',
  },
  {
    slug: 'sync-ncert-kech102',
    title: 'Structure of Atom (Class 11 Chemistry)',
    author: 'NCERT',
    subject: 'Chemistry',
    url: 'https://ncert.nic.in/textbook/pdf/kech102.pdf',
    license: LICENSE_NCERT,
    blurb: 'Class 11 Chemistry, Chapter 2 (Structure of Atom). Official free NCERT chapter PDF.',
  },
  {
    slug: 'sync-ncert-kemh101',
    title: 'Sets (Class 11 Mathematics)',
    author: 'NCERT',
    subject: 'Mathematics',
    url: 'https://ncert.nic.in/textbook/pdf/kemh101.pdf',
    license: LICENSE_NCERT,
    blurb: 'Class 11 Mathematics, Chapter 1 (Sets). Official free NCERT chapter PDF.',
  },
  {
    slug: 'sync-ncert-kemh102',
    title: 'Relations and Functions (Class 11 Mathematics)',
    author: 'NCERT',
    subject: 'Mathematics',
    url: 'https://ncert.nic.in/textbook/pdf/kemh102.pdf',
    license: LICENSE_NCERT,
    blurb: 'Class 11 Mathematics, Chapter 2 (Relations and Functions). Official free NCERT chapter PDF.',
  },
];

const OVERSIZED_CANDIDATES = [
  {
    title: 'OpenStax College Physics 2e',
    url: 'https://assets.openstax.org/oscms-prodcms/media/documents/College_Physics_2e-WEB.pdf',
    license: 'CC BY 4.0',
  },
  {
    title: 'OpenStax Calculus Volume 1',
    url: 'https://assets.openstax.org/oscms-prodcms/media/documents/Calculus_Volume_1_-_WEB.pdf',
    license: 'CC BY-NC-SA 4.0',
  },
];

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function descriptionFor(book) {
  return [
    book.blurb,
    `Source: ${book.url}`,
    `License: ${book.license} (ncert.nic.in). Local catalog copy of the official free PDF for category testing.`,
  ].join(' ');
}

function isPdfFile(filePath) {
  if (!fs.existsSync(filePath)) return false;
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size < 1024) return false;
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(5);
  fs.readSync(fd, buf, 0, 5, 0);
  fs.closeSync(fd);
  return buf.toString('utf8') === '%PDF-';
}

function curl(args) {
  return new Promise((resolve, reject) => {
    execFile('curl', args, { timeout: 150000, maxBuffer: 2 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const detail = String(stderr || err.message || '').trim();
        const error = new Error(detail.split('\n').pop() || err.message);
        if (err.code === 63 || /Maximum file size exceeded/i.test(detail)) error.skip = true;
        reject(error);
        return;
      }
      resolve(stdout || '');
    });
  });
}

async function downloadToFile(url, destPath) {
  const tmpPath = `${destPath}.partial`;
  if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  try {
    await curl([
      '-fsSL',
      '--retry', '4',
      '--retry-all-errors',
      '--retry-delay', '1',
      '--max-time', '120',
      '--max-filesize', String(MAX_BYTES),
      '-A', USER_AGENT,
      '-o', tmpPath,
      url,
    ]);
  } catch (err) {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    throw err;
  }
  const bytes = fs.statSync(tmpPath).size;
  if (bytes > MAX_BYTES) {
    fs.unlinkSync(tmpPath);
    const err = new Error(`Download exceeded 25MB (${formatBytes(bytes)})`);
    err.skip = true;
    throw err;
  }
  fs.renameSync(tmpPath, destPath);
  return bytes;
}

function lastHttpStatus(headerText) {
  const matches = [...String(headerText).matchAll(/^HTTP\/\d(?:\.\d)?\s+(\d+)/gim)];
  return matches.length ? Number(matches[matches.length - 1][1]) : 0;
}

function headerValue(headerText, name) {
  const lines = String(headerText).split(/\r?\n/);
  let value = '';
  let seenStatus = false;
  for (const line of lines) {
    if (/^HTTP\//i.test(line)) {
      seenStatus = true;
      value = '';
      continue;
    }
    if (!seenStatus) continue;
    const match = line.match(new RegExp(`^${name}:\\s*(.+)$`, 'i'));
    if (match) value = match[1].trim();
  }
  return value;
}

async function ensurePdf(book, destPath) {
  if (isPdfFile(destPath)) {
    return { bytes: fs.statSync(destPath).size, downloaded: false };
  }
  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const bytes = await downloadToFile(book.url, destPath);
      if (!isPdfFile(destPath)) throw new Error('Downloaded file is not a PDF');
      return { bytes, downloaded: true };
    } catch (err) {
      lastError = err;
      if (err.skip) throw err;
      console.log(`  [retry] ${book.slug} attempt ${attempt} failed: ${err.message}`);
    }
  }
  throw lastError;
}

async function inspectPdf(pdfPath) {
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await pdfjsLib.getDocument({ data, disableFontFace: true, isEvalSupported: false }).promise;
  try {
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    if (!viewport || viewport.width <= 0 || viewport.height <= 0) {
      throw new Error('Page 1 did not open');
    }
    if (!doc.numPages || doc.numPages < 1) throw new Error('PDF has no pages');
    return doc.numPages;
  } finally {
    await doc.destroy();
  }
}

function categoryMatches(category, subject) {
  const aliases = SUBJECT_ALIASES[subject] || [subject.toLowerCase()];
  const haystack = `${category.name} ${category.slug || ''}`;
  return aliases.some((alias) => new RegExp(`\\b${alias}\\b`, 'i').test(haystack));
}

async function resolveCategory(subject, cache) {
  const matches = cache
    .filter((category) => category.isActive !== false && categoryMatches(category, subject))
    .sort((a, b) => {
      const aExact = a.name.toLowerCase() === subject.toLowerCase() ? 0 : 1;
      const bExact = b.name.toLowerCase() === subject.toLowerCase() ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      return a.name.length - b.name.length;
    });
  if (matches[0]) return { doc: matches[0], created: false };

  const created = await Category.create({
    name: subject,
    description: `Open textbook catalog for ${subject}`,
    isActive: true,
  });
  cache.push(created);
  return { doc: created, created: true };
}

async function upsertBook(book, categoryId, pdfFile, totalPages) {
  const description = descriptionFor(book);
  return Book.findOneAndUpdate(
    { slug: book.slug },
    {
      $set: {
        slug: book.slug,
        title: book.title,
        author: book.author,
        description,
        category: categoryId,
        pdfFile,
        totalPages,
        previewPages: Math.max(1, Math.min(5, totalPages)),
        isFree: true,
        price: 0,
        isPublished: true,
        approvalStatus: 'approved',
        visibility: 'public_free',
        language: 'en',
        textDirection: 'ltr',
      },
      $setOnInsert: { pdfVersion: 1 },
    },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
}

async function noteOversizedSources() {
  const skipped = [];
  for (const source of OVERSIZED_CANDIDATES) {
    try {
      const headers = await curl(['-sI', '-L', '--max-time', '25', '-A', USER_AGENT, source.url]);
      const status = lastHttpStatus(headers);
      const length = Number(headerValue(headers, 'content-length') || 0);
      if (status !== 200) {
        skipped.push({ ...source, reason: `HTTP ${status || 'error'} while checking size; not downloaded` });
        continue;
      }
      if (!length || length > MAX_BYTES) {
        const sizeLabel = length ? formatBytes(length) : 'unknown size';
        skipped.push({ ...source, reason: `${sizeLabel} exceeds the 25MB chapter limit` });
        continue;
      }
      skipped.push({
        ...source,
        reason: `HEAD reported ${formatBytes(length)} but this job only syncs the NCERT chapter set`,
      });
    } catch (err) {
      skipped.push({ ...source, reason: `Size check failed (${err.message}); not downloaded` });
    }
  }
  return skipped;
}

async function main() {
  await connectForScript();
  fs.mkdirSync(BOOKS_DIR, { recursive: true });

  const categories = await Category.find({});
  const synced = [];
  const failed = [];

  for (const book of BOOKS) {
    const destPath = path.join(BOOKS_DIR, `${book.slug}.pdf`);
    try {
      const { doc: category, created } = await resolveCategory(book.subject, categories);
      if (created) console.log(`[books:sync] created category ${category.name}`);

      const file = await ensurePdf(book, destPath);
      const totalPages = await inspectPdf(destPath);
      await upsertBook(book, category._id, destPath, totalPages);

      const row = {
        title: book.title,
        category: category.name,
        license: book.license,
        path: destPath,
        bytes: file.bytes,
        pages: totalPages,
        file: file.downloaded ? 'downloaded' : 'already on disk',
      };
      synced.push(row);
      console.log(
        `[books:sync] ${row.title} | ${row.category} | ${row.license} | ${row.path} | ${formatBytes(row.bytes)} | ${row.pages} pages | ${row.file}`
      );
    } catch (err) {
      failed.push({ title: book.title, url: book.url, reason: err.message });
      console.log(`[books:sync] FAILED ${book.title} | ${book.url} | ${err.message}`);
    }
  }

  const skipped = await noteOversizedSources();
  for (const source of skipped) {
    console.log(`[books:sync] skipped ${source.title} | ${source.license} | ${source.reason} | ${source.url}`);
  }

  console.log(`[books:sync] summary synced=${synced.length} failed=${failed.length} skipped_sources=${skipped.length}`);

  await disconnectScript();
  if (failed.length) process.exit(1);
  process.exit(0);
}

main().catch(async (err) => {
  console.error(`[books:sync] MongoDB or script error: ${err.message}`);
  try { await disconnectScript(); } catch (_) { /* already closed */ }
  process.exit(1);
});
