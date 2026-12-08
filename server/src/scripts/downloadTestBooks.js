/**
 * Download and prepare real public-domain test books into server/.tmp-real-books/
 * (gitignored). Intended for end-to-end ingestion, reader, search, and stress tests.
 *
 * Usage:
 *   node src/scripts/downloadTestBooks.js [--force]
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { convertBookFile } = require('../services/bookConversion');

const FIXTURES_DIR = path.resolve(__dirname, '../../.tmp-real-books');
const FORCE = process.argv.includes('--force');

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const downloadFile = (url, destPath, redirectsLeft = 6) =>
  new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(
      url,
      { headers: { 'User-Agent': 'StudyPathShala-RealBookTest/1.0' }, timeout: 45000 },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) return reject(new Error(`Too many redirects for ${url}`));
          const nextUrl = new URL(res.headers.location, url).toString();
          return downloadFile(nextUrl, destPath, redirectsLeft - 1).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} downloading ${url}`));
        }
        const tmpPath = `${destPath}.part`;
        const out = fs.createWriteStream(tmpPath);
        res.pipe(out);
        out.on('finish', () => {
          out.close(() => {
            fs.renameSync(tmpPath, destPath);
            resolve();
          });
        });
        out.on('error', (err) => {
          out.close(() => {
            if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
            reject(err);
          });
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error(`Timeout downloading ${url}`)));
    req.on('error', reject);
  });

/** TXT -> PDF with outline chapters, using the same converter as the upload endpoints. */
const createPdfFromText = async ({ txtPath, outputPath, title, author }) => {
  const info = await convertBookFile({ format: 'txt', inputPath: txtPath, outputPath, title, author });
  return { chaptersFound: info.outlineCount, pageCount: info.pageCount };
};

/**
 * Create a tiny valid PNG cover image (200x280) using node-canvas so cover upload works offline/deterministically.
 */
const createSampleCoverPng = (destPath) => {
  const { createCanvas } = require('canvas');
  const canvas = createCanvas(200, 280);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 200, 280);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('StudyPathShala', 22, 120);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Real Book Fixture', 34, 150);
  fs.writeFileSync(destPath, canvas.toBuffer('image/png'));
};

const SOURCES = {
  txt: [
    {
      id: 'pride-and-prejudice',
      title: 'Pride and Prejudice',
      author: 'Jane Austen',
      url: 'https://www.gutenberg.org/files/1342/1342-0.txt',
    },
    {
      id: 'alice-in-wonderland',
      title: "Alice's Adventures in Wonderland",
      author: 'Lewis Carroll',
      url: 'https://www.gutenberg.org/files/11/11-0.txt',
    },
    {
      id: 'frankenstein',
      title: 'Frankenstein',
      author: 'Mary Shelley',
      url: 'https://www.gutenberg.org/files/84/84-0.txt',
    },
    {
      id: 'moby-dick',
      title: 'Moby-Dick; or, The Whale',
      author: 'Herman Melville',
      url: 'https://www.gutenberg.org/files/2701/2701-0.txt',
    },
  ],
  pdf: [
    {
      id: 'attention-is-all-you-need',
      title: 'Attention Is All You Need',
      author: 'Ashish Vaswani et al.',
      url: 'https://arxiv.org/pdf/1706.03762',
    },
    {
      id: 'rfc9110-http-semantics',
      title: 'RFC 9110: HTTP Semantics',
      author: 'R. Fielding, M. Nottingham, J. Reschke',
      url: 'https://www.rfc-editor.org/rfc/rfc9110.pdf',
    },
  ],
  epub: [
    {
      id: 'pride-and-prejudice-epub',
      title: 'Pride and Prejudice (EPUB)',
      author: 'Jane Austen',
      url: 'https://www.gutenberg.org/cache/epub/1342/pg1342.epub',
    },
  ],
};

async function main() {
  ensureDir(FIXTURES_DIR);

  const coverPath = path.join(FIXTURES_DIR, 'sample-cover.png');
  if (FORCE || !fs.existsSync(coverPath)) {
    createSampleCoverPng(coverPath);
  }

  const manifest = { coverPath, pdfs: [], epubs: [], txts: [] };

  for (const item of SOURCES.txt) {
    const txtPath = path.join(FIXTURES_DIR, `${item.id}.txt`);
    const pdfPath = path.join(FIXTURES_DIR, `${item.id}.pdf`);
    if (FORCE || !fs.existsSync(txtPath) || fs.statSync(txtPath).size < 1000) {
      console.log(`Downloading TXT: ${item.title}...`);
      await downloadFile(item.url, txtPath);
    }
    manifest.txts.push({ ...item, path: txtPath, sizeBytes: fs.statSync(txtPath).size });

    if (FORCE || !fs.existsSync(pdfPath) || fs.statSync(pdfPath).size < 1000) {
      console.log(`Converting TXT -> PDF: ${item.title}...`);
      const info = await createPdfFromText({
        txtPath,
        outputPath: pdfPath,
        title: item.title,
        author: item.author,
      });
      console.log(`  Generated ${path.basename(pdfPath)} (${info.pageCount} pages, ${info.chaptersFound} outline chapters)`);
    }
    manifest.pdfs.push({
      id: item.id,
      title: item.title,
      author: item.author,
      sourceType: 'gutenberg-txt-to-pdf',
      path: pdfPath,
      sizeBytes: fs.statSync(pdfPath).size,
    });
  }

  for (const item of SOURCES.pdf) {
    const pdfPath = path.join(FIXTURES_DIR, `${item.id}.pdf`);
    if (FORCE || !fs.existsSync(pdfPath) || fs.statSync(pdfPath).size < 1000) {
      console.log(`Downloading native PDF: ${item.title}...`);
      await downloadFile(item.url, pdfPath);
    }
    manifest.pdfs.push({
      id: item.id,
      title: item.title,
      author: item.author,
      sourceType: 'native-pdf',
      path: pdfPath,
      sizeBytes: fs.statSync(pdfPath).size,
    });
  }

  for (const item of SOURCES.epub) {
    const epubPath = path.join(FIXTURES_DIR, `${item.id}.epub`);
    if (FORCE || !fs.existsSync(epubPath) || fs.statSync(epubPath).size < 1000) {
      console.log(`Downloading EPUB: ${item.title}...`);
      await downloadFile(item.url, epubPath);
    }
    manifest.epubs.push({
      ...item,
      path: epubPath,
      sizeBytes: fs.statSync(epubPath).size,
    });
  }

  const manifestPath = path.join(FIXTURES_DIR, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nFixtures ready in ${FIXTURES_DIR}`);
  console.log(`Manifest: ${manifestPath}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Failed to download test books:', err);
    process.exit(1);
  });
}

module.exports = { main, FIXTURES_DIR };
