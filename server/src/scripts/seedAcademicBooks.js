/**
 * Seed Script: Downloads real open-access academic textbooks and adds them to the platform.
 * Perfect for Indian college student audiences (CS, Maths, AI, Physics).
 *
 * Usage: node src/scripts/seedAcademicBooks.js
 */

const { connectForScript, disconnectScript } = require('./scriptMongo');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { createCanvas } = require('canvas');
const Category = require('../models/Category');
const Book = require('../models/Book');

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const BOOKS_DIR = path.join(UPLOAD_DIR, 'books');
const COVERS_DIR = path.join(UPLOAD_DIR, 'covers');

// Ensure directories exist
[BOOKS_DIR, COVERS_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ====== ACADEMIC CATEGORIES ======
const ACADEMIC_CATEGORIES = [
  { name: 'Computer Science & Programming', description: 'Programming languages, algorithms, and software engineering' },
  { name: 'Mathematics & Statistics', description: 'Linear algebra, calculus, statistics, and discrete math' },
  { name: 'Data Science & AI', description: 'Machine learning, neural networks, and data analysis' },
  { name: 'Economics & Finance', description: 'Microeconomics, macroeconomics, and personal finance' },
  { name: 'Science & Engineering', description: 'Physics, chemistry, and general engineering sciences' },
];

// ====== HIGH QUALITY OPEN ACCESS TEXTBOOKS ======
const ACADEMIC_BOOKS = [
  {
    title: 'Think Python 2e',
    author: 'Allen B. Downey',
    category: 'Computer Science & Programming',
    url: 'https://greenteapress.com/thinkpython2/thinkpython2.pdf',
    description: 'An excellent introduction to Python programming for beginners. It starts with basic concepts and gradually moves to advanced topics like data structures, recursion, and object-oriented programming.'
  },
  {
    title: 'Introduction to Applied Linear Algebra',
    author: 'Stephen Boyd and Lieven Vandenberghe',
    category: 'Mathematics & Statistics',
    url: 'https://web.stanford.edu/~boyd/vmls/vmls.pdf',
    description: 'A modern introduction to vectors, matrices, and least squares, focusing on practical applications in data science, machine learning, and engineering.'
  },
  {
    title: 'Mining of Massive Datasets',
    author: 'Jure Leskovec, Anand Rajaraman, and Jeffrey David Ullman',
    category: 'Data Science & AI',
    url: 'http://infolab.stanford.edu/~ullman/mmds/book.pdf',
    description: 'A foundational textbook from Stanford University covering data mining, page rank, link analysis, clustering, and large-scale machine learning algorithms.'
  },
  {
    title: 'Algorithms',
    author: 'Jeff Erickson',
    category: 'Computer Science & Programming',
    url: 'https://jeffe.cs.illinois.edu/teaching/algorithms/book/Algorithms-JeffE.pdf',
    description: 'A comprehensive, clear introductory textbook on algorithmic analysis, dynamic programming, greedy algorithms, and graph algorithms.'
  },
  {
    title: 'Single Variable Calculus',
    author: 'David Guichard',
    category: 'Mathematics & Statistics',
    url: 'https://www.whitman.edu/mathematics/calculus/calculus.pdf',
    description: 'A comprehensive textbook covering single variable calculus (limits, derivatives, integration, and series) with practical examples and exercises.'
  }
];

// ====== COVER COLOR PALETTES ======
const PALETTES = [
  { bg: ['#6366f1', '#4f46e5'], text: '#ffffff', accent: '#c7d2fe' }, // Indigo
  { bg: ['#2563eb', '#1d4ed8'], text: '#ffffff', accent: '#bfdbfe' }, // Blue
  { bg: ['#7c3aed', '#6d28d9'], text: '#ffffff', accent: '#ddd6fe' }, // Violet
  { bg: ['#059669', '#047857'], text: '#ffffff', accent: '#a7f3d0' }, // Emerald
  { bg: ['#be185d', '#9d174d'], text: '#ffffff', accent: '#fbcfe8' }, // Pink
  { bg: ['#1e293b', '#0f172a'], text: '#ffffff', accent: '#94a3b8' }, // Slate
];

// ====== GENERATE COVER IMAGE ======
function generateCover(title, author, category, outputPath) {
  const width = 400;
  const height = 560;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Pick palette based on title hash
  const hash = title.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const palette = PALETTES[hash % PALETTES.length];

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bg[0]);
  grad.addColorStop(1, palette.bg[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Decorative shapes
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(width * 0.8, height * 0.2, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(width * 0.15, height * 0.75, 90, 0, Math.PI * 2);
  ctx.fill();

  // Decorative lines
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = 100 + i * 80;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(width - 30, y);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;

  // Category badge at top
  if (category) {
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    const badgeW = ctx.measureText(category).width + 40;
    const badgeX = (width - badgeW) / 2;
    roundRect(ctx, badgeX, 30, badgeW, 28, 14);
    ctx.fill();

    ctx.fillStyle = palette.accent;
    ctx.font = '12px Helvetica';
    ctx.textAlign = 'center';
    ctx.fillText(category.toUpperCase(), width / 2, 49);
  }

  // Title
  ctx.fillStyle = palette.text;
  ctx.textAlign = 'center';
  const titleSize = title.length > 30 ? 24 : title.length > 20 ? 28 : 32;
  ctx.font = `bold ${titleSize}px Helvetica`;
  wrapText(ctx, title, width / 2, 180, width - 60, titleSize + 6);

  // Divider line
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 40, 340);
  ctx.lineTo(width / 2 + 40, 340);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Author
  ctx.fillStyle = palette.accent;
  ctx.font = '16px Helvetica';
  ctx.textAlign = 'center';
  ctx.fillText(author, width / 2, 375);

  // Bottom badge
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundRect(ctx, 100, height - 60, width - 200, 30, 15);
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.font = '10px Helvetica';
  ctx.globalAlpha = 0.7;
  ctx.fillText('StudyPathShala', width / 2, height - 41);
  ctx.globalAlpha = 1;

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(outputPath, buffer);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let currentY = y;
  for (const word of words) {
    const testLine = line + word + ' ';
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line.trim(), x, currentY);
      line = word + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
}

// ====== DOWNLOAD HELPER WITH REDIRECTS ======
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const makeRequest = (requestUrl, redirects = 0) => {
      if (redirects > 5) return reject(new Error('Too many redirects'));

      const client = requestUrl.startsWith('https') ? https : http;
      client.get(requestUrl, (res) => {
        // Handle redirect
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          let nextUrl = res.headers.location;
          // Resolve relative path if needed
          if (!nextUrl.startsWith('http')) {
            const urlObj = new URL(requestUrl);
            nextUrl = `${urlObj.protocol}//${urlObj.host}${nextUrl}`;
          }
          return makeRequest(nextUrl, redirects + 1);
        }

        if (res.statusCode !== 200) {
          return reject(new Error(`Failed to download (HTTP ${res.statusCode})`));
        }

        const file = fs.createWriteStream(destPath);
        res.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve();
        });
        file.on('error', (err) => {
          file.close();
          if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
          reject(err);
        });
      }).on('error', reject);
    };

    makeRequest(url);
  });
}

// ====== GET PAGE COUNT ======
async function getPageCount(pdfPath) {
  try {
    const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
    const data = new Uint8Array(fs.readFileSync(pdfPath));
    const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
    const count = doc.numPages;
    doc.destroy();
    return count;
  } catch (err) {
    console.log(`    [warning] Could not extract PDF page count: ${err.message}`);
    return 100; // sensible fallback
  }
}

// ====== MAIN SEED FUNCTION ======
async function main() {
  try {
    await connectForScript();

    // 1. Seed Categories
    console.log('--- Seeding Academic Categories ---');
    const categoryMap = {};
    for (const cat of ACADEMIC_CATEGORIES) {
      const existing = await Category.findOne({ name: cat.name });
      if (existing) {
        categoryMap[cat.name] = existing._id;
        console.log(`  [exists] Category: ${cat.name}`);
      } else {
        const created = await Category.create(cat);
        categoryMap[cat.name] = created._id;
        console.log(`  [created] Category: ${cat.name}`);
      }
    }

    // 2. Download and seed Academic Textbooks
    console.log('\n--- Seeding Academic Textbooks ---');
    let addedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < ACADEMIC_BOOKS.length; i++) {
      const bookData = ACADEMIC_BOOKS[i];
      const progress = `[${i + 1}/${ACADEMIC_BOOKS.length}]`;

      // Check if already exists
      const existing = await Book.findOne({ title: bookData.title, author: bookData.author });
      if (existing) {
        console.log(`  ${progress} [skip] "${bookData.title}" already exists`);
        skippedCount++;
        continue;
      }

      const safeTitle = bookData.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
      const pdfPath = path.join(BOOKS_DIR, `${safeTitle}.pdf`);
      const coverPath = path.join(COVERS_DIR, `${safeTitle}.png`);

      try {
        console.log(`  ${progress} Downloading PDF from ${bookData.url} ...`);
        await downloadFile(bookData.url, pdfPath);

        // Generate Cover Image
        console.log(`  ${progress} Generating book cover...`);
        generateCover(bookData.title, bookData.author, bookData.category, coverPath);

        // Get actual page count from PDF
        console.log(`  ${progress} Parsing PDF for page count...`);
        const totalPages = await getPageCount(pdfPath);

        // Create Book Document
        await Book.create({
          title: bookData.title,
          author: bookData.author,
          description: bookData.description,
          category: categoryMap[bookData.category],
          pdfFile: pdfPath,
          coverImage: `covers/${safeTitle}.png`,
          totalPages,
          previewPages: Math.min(15, Math.ceil(totalPages * 0.1)),
          isFree: true,
          price: 0,
          isPublished: true,
          language: 'en',
          textDirection: 'ltr',
        });

        console.log(`  ${progress} [done] Added "${bookData.title}" (${totalPages} pages)`);
        addedCount++;
      } catch (err) {
        console.log(`  ${progress} [fail] Failed to add "${bookData.title}": ${err.message}`);
        failedCount++;
        // Cleanup failed downloads
        if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
        if (fs.existsSync(coverPath)) fs.unlinkSync(coverPath);
      }
    }

    console.log('\n--- Seeding Summary ---');
    console.log(`  New Books Added: ${addedCount}`);
    console.log(`  Skipped (Existing): ${skippedCount}`);
    console.log(`  Failed Downloads: ${failedCount}`);
    console.log(`  Total Books in Database: ${await Book.countDocuments()}`);
    console.log('\nAll done!');

    await disconnectScript();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error during seeding:', error.message);
    try {
      await disconnectScript();
    } catch (_) {}
    process.exit(1);
  }
}

main();
