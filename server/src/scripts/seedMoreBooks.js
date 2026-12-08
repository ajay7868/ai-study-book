/**
 * Seed Script V2: More books + generates cover images for ALL books.
 *
 * Usage: node src/scripts/seedMoreBooks.js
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

[BOOKS_DIR, COVERS_DIR].forEach((d) => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

// ====== COVER COLOR PALETTES ======
const PALETTES = [
  { bg: ['#6366f1', '#4f46e5'], text: '#ffffff', accent: '#c7d2fe' }, // Indigo
  { bg: ['#2563eb', '#1d4ed8'], text: '#ffffff', accent: '#bfdbfe' }, // Blue
  { bg: ['#7c3aed', '#6d28d9'], text: '#ffffff', accent: '#ddd6fe' }, // Violet
  { bg: ['#059669', '#047857'], text: '#ffffff', accent: '#a7f3d0' }, // Emerald
  { bg: ['#dc2626', '#b91c1c'], text: '#ffffff', accent: '#fecaca' }, // Red
  { bg: ['#d97706', '#b45309'], text: '#ffffff', accent: '#fde68a' }, // Amber
  { bg: ['#0891b2', '#0e7490'], text: '#ffffff', accent: '#a5f3fc' }, // Cyan
  { bg: ['#be185d', '#9d174d'], text: '#ffffff', accent: '#fbcfe8' }, // Pink
  { bg: ['#1e293b', '#0f172a'], text: '#ffffff', accent: '#94a3b8' }, // Slate
  { bg: ['#4338ca', '#3730a3'], text: '#ffffff', accent: '#c7d2fe' }, // Deep Indigo
  { bg: ['#15803d', '#166534'], text: '#ffffff', accent: '#bbf7d0' }, // Green
  { bg: ['#9333ea', '#7e22ce'], text: '#ffffff', accent: '#e9d5ff' }, // Purple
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
  const titleSize = title.length > 30 ? 26 : title.length > 20 ? 30 : 34;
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

  // Save as PNG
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

// ====== ADDITIONAL BOOKS ======
const MORE_BOOKS = [
  // Technology & Programming
  { title: 'The Art of Unix Programming', author: 'Eric S. Raymond', category: 'Technology', url: 'https://www.gutenberg.org/files/22/22-0.txt', description: 'A deep dive into Unix philosophy and design principles. Essential for software engineers and system architects.' },
  { title: 'Tractatus Logico-Philosophicus', author: 'Ludwig Wittgenstein', category: 'Philosophy', url: 'https://www.gutenberg.org/files/5740/5740-0.txt', description: 'Wittgenstein foundational work on logic, language, and the limits of what can be said. Revolutionized analytical philosophy.' },
  { title: 'The Problems of Philosophy', author: 'Bertrand Russell', category: 'Philosophy', url: 'https://www.gutenberg.org/files/5827/5827-0.txt', description: 'Russell accessible introduction to philosophy. Covers knowledge, reality, and the value of philosophical inquiry.' },
  { title: 'Utopia', author: 'Thomas More', category: 'Political Science', url: 'https://www.gutenberg.org/files/2130/2130-0.txt', description: 'More vision of an ideal society on a fictional island. A foundational work of political philosophy and social commentary.' },
  { title: 'The Social Contract', author: 'Jean-Jacques Rousseau', category: 'Political Science', url: 'https://www.gutenberg.org/files/46333/46333-0.txt', description: 'Rousseau theory of government by consent. "Man is born free, and everywhere he is in chains."' },

  // Psychology
  { title: 'Psychology: Briefer Course', author: 'William James', category: 'Psychology', url: 'https://www.gutenberg.org/files/2610/2610-0.txt', description: 'William James accessible overview of psychology covering consciousness, memory, emotion, and the self.' },
  { title: 'Studies in the Psychology of Sex', author: 'Havelock Ellis', category: 'Psychology', url: 'https://www.gutenberg.org/files/13610/13610-0.txt', description: 'A pioneering work in the scientific study of human sexuality and sexual behavior.' },

  // Science
  { title: 'The Voyage of the Beagle', author: 'Charles Darwin', category: 'Science', url: 'https://www.gutenberg.org/files/944/944-0.txt', description: 'Darwin journal of his five-year voyage around the world that led to his theory of evolution.' },
  { title: 'Opticks', author: 'Isaac Newton', category: 'Science', url: 'https://www.gutenberg.org/files/33504/33504-0.txt', description: 'Newton experiments and theories on the nature of light, color, and optics.' },
  { title: 'A Short History of Nearly Everything', author: 'Bill Bryson', category: 'Science', url: 'https://www.gutenberg.org/files/3608/3608-0.txt', description: 'An accessible journey through the history of science, from the Big Bang to the rise of civilization.' },

  // Economics
  { title: 'Capital Volume I', author: 'Karl Marx', category: 'Economics', url: 'https://www.gutenberg.org/files/46/46-0.txt', description: 'Marx analysis of capitalism, labor theory of value, and the dynamics of economic systems.' },
  { title: 'The Theory of the Leisure Class', author: 'Thorstein Veblen', category: 'Economics', url: 'https://www.gutenberg.org/files/833/833-0.txt', description: 'Veblen critique of conspicuous consumption and the role of status in economic behavior.' },

  // History
  { title: 'The Histories', author: 'Herodotus', category: 'History', url: 'https://www.gutenberg.org/files/2707/2707-0.txt', description: 'The first great work of history in Western literature. Covers the Greco-Persian Wars and ancient civilizations.' },
  { title: 'The Decline and Fall of the Roman Empire', author: 'Edward Gibbon', category: 'History', url: 'https://www.gutenberg.org/files/25717/25717-0.txt', description: 'Gibbon monumental history tracing Rome from the height of its power to its ultimate collapse.' },
  { title: 'The Federalist Papers', author: 'Alexander Hamilton', category: 'History', url: 'https://www.gutenberg.org/files/1404/1404-0.txt', description: 'The collection of essays arguing for ratification of the US Constitution. Foundation of American government.' },

  // Self Help & Personal Development
  { title: 'The Autobiography of Benjamin Franklin', author: 'Benjamin Franklin', category: 'Self Help', url: 'https://www.gutenberg.org/files/148/148-0.txt', description: 'Life lessons from one of America greatest minds. A blueprint for self-improvement and civic virtue.' },
  { title: 'Up from Slavery', author: 'Booker T. Washington', category: 'Self Help', url: 'https://www.gutenberg.org/files/2376/2376-0.txt', description: 'The inspiring autobiography of Booker T. Washington, from slavery to becoming a leading educator and reformer.' },
  { title: 'The Story of My Life', author: 'Helen Keller', category: 'Self Help', url: 'https://www.gutenberg.org/files/2397/2397-0.txt', description: 'Helen Keller remarkable autobiography of overcoming deafness and blindness to achieve greatness.' },

  // Fiction (more variety)
  { title: 'Around the World in Eighty Days', author: 'Jules Verne', category: 'Fiction', url: 'https://www.gutenberg.org/files/103/103-0.txt', description: 'Phileas Fogg bets he can travel around the world in 80 days. A thrilling adventure across continents.' },
  { title: 'The Time Machine', author: 'H.G. Wells', category: 'Fiction', url: 'https://www.gutenberg.org/files/35/35-0.txt', description: 'A scientist travels 800,000 years into the future and discovers the dark fate of humanity.' },
  { title: 'Twenty Thousand Leagues Under the Sea', author: 'Jules Verne', category: 'Fiction', url: 'https://www.gutenberg.org/files/164/164-0.txt', description: 'Captain Nemo and the submarine Nautilus explore the depths of the ocean. Classic science fiction adventure.' },
  { title: 'The Strange Case of Dr Jekyll and Mr Hyde', author: 'Robert Louis Stevenson', category: 'Fiction', url: 'https://www.gutenberg.org/files/43/43-0.txt', description: 'The classic tale of dual personality — a respectable doctor and his evil alter ego.' },
  { title: 'The Scarlet Letter', author: 'Nathaniel Hawthorne', category: 'Fiction', url: 'https://www.gutenberg.org/files/25344/25344-0.txt', description: 'A woman is condemned for adultery in Puritan Boston. A powerful exploration of sin, guilt, and redemption.' },
  { title: 'Great Expectations', author: 'Charles Dickens', category: 'Fiction', url: 'https://www.gutenberg.org/files/1400/1400-0.txt', description: 'Young orphan Pip journey from poverty to wealth in Victorian England. A tale of ambition and self-discovery.' },
  { title: 'Don Quixote', author: 'Miguel de Cervantes', category: 'Fiction', url: 'https://www.gutenberg.org/files/996/996-0.txt', description: 'The original novel. An aging gentleman becomes a knight-errant, tilting at windmills and chasing impossible dreams.' },
  { title: 'The Metamorphosis', author: 'Franz Kafka', category: 'Fiction', url: 'https://www.gutenberg.org/files/5200/5200-0.txt', description: 'Gregor Samsa wakes up transformed into a giant insect. Kafka surreal masterpiece on alienation and identity.' },
  { title: 'A Christmas Carol', author: 'Charles Dickens', category: 'Fiction', url: 'https://www.gutenberg.org/files/46/46-0.txt', description: 'Miserly Scrooge is visited by three ghosts on Christmas Eve. The beloved holiday classic about redemption.' },

  // Art & Culture
  { title: 'The Art of Worldly Wisdom', author: 'Baltasar Gracian', category: 'Art & Culture', url: 'https://www.gutenberg.org/files/9529/9529-0.txt', description: '300 maxims on life, character, and success. A timeless manual for navigating the world with grace.' },

  // Mathematics
  { title: 'Flatland', author: 'Edwin A. Abbott', category: 'Mathematics', url: 'https://www.gutenberg.org/files/201/201-0.txt', description: 'A mathematical satire about a two-dimensional world. Explores dimensions, perspective, and social hierarchy.' },
];

// ====== DOWNLOAD HELPER ======
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(destPath);
    client.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
        const loc = res.headers.location;
        const c2 = loc.startsWith('https') ? https : http;
        const f2 = fs.createWriteStream(destPath);
        c2.get(loc, (r2) => { r2.pipe(f2); f2.on('finish', () => { f2.close(); resolve(); }); }).on('error', reject);
        return;
      }
      if (res.statusCode !== 200) { file.close(); if (fs.existsSync(destPath)) fs.unlinkSync(destPath); return reject(new Error(`HTTP ${res.statusCode}`)); }
      res.pipe(file);
      file.on('finish', () => { file.close(); resolve(); });
    }).on('error', (e) => { file.close(); if (fs.existsSync(destPath)) fs.unlinkSync(destPath); reject(e); });
  });
}

// ====== GUTENBERG TEXT CLEANER ======
function cleanGutenbergText(text) {
  const startMarkers = [
    '*** START OF THIS PROJECT GUTENBERG EBOOK',
    '*** START OF THE PROJECT GUTENBERG EBOOK',
    '***START OF THE PROJECT GUTENBERG EBOOK',
    '***START OF THIS PROJECT GUTENBERG EBOOK'
  ];
  let startIdx = 0;
  for (const marker of startMarkers) {
    const idx = text.indexOf(marker);
    if (idx !== -1) {
      const endOfLine = text.indexOf('\n', idx);
      startIdx = endOfLine !== -1 ? endOfLine + 1 : idx + marker.length;
      break;
    }
  }

  const endMarkers = [
    '*** END OF THIS PROJECT GUTENBERG EBOOK',
    '*** END OF THE PROJECT GUTENBERG EBOOK',
    '***END OF THE PROJECT GUTENBERG EBOOK',
    '***END OF THIS PROJECT GUTENBERG EBOOK'
  ];
  let endIdx = text.length;
  for (const marker of endMarkers) {
    const idx = text.indexOf(marker);
    if (idx !== -1) {
      endIdx = idx;
      break;
    }
  }

  let content = text.slice(startIdx, endIdx).trim();
  const rawParagraphs = content.split(/\r?\n\r?\n/);
  const cleanParagraphs = [];

  for (const p of rawParagraphs) {
    const trimmed = p.trim();
    if (!trimmed) continue;
    const merged = trimmed.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ');
    cleanParagraphs.push(merged);
  }

  return cleanParagraphs;
}

// ====== CREATE PDF FROM TEXT ======
async function createPdfFromText(text, outputPath, title, author) {
  const PDFDocument = require('pdfkit');
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ 
      size: 'A4', 
      margins: { top: 70, bottom: 70, left: 60, right: 60 }, 
      bufferPages: true, // Buffer all pages in memory
      info: { Title: title, Author: author } 
    });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    // Title page
    doc.fontSize(32).font('Helvetica-Bold').fillColor('#1e293b').text(title, { align: 'center' });
    doc.moveDown(1.5);
    doc.fontSize(18).font('Helvetica').fillColor('#475569').text(`by ${author}`, { align: 'center' });
    doc.moveDown(3);
    doc.fontSize(11).fillColor('#94a3b8').text('Available free on StudyPathShala', { align: 'center' });
    doc.addPage();

    const paragraphs = cleanGutenbergText(text);
    doc.fontSize(11).font('Helvetica').fillColor('#0f172a');
    
    let count = 0;
    for (const p of paragraphs) {
      if (count > 2500) break; // Cap at comfortable length (~120 pages) for performance
      
      const t = p.trim();
      if (!t) continue;
      
      if (
        (t.toUpperCase() === t && t.length < 60 && t.length > 3) || 
        t.startsWith('CHAPTER ') || 
        t.startsWith('Chapter ')
      ) {
        doc.addPage();
        doc.moveDown(2);
        doc.fontSize(18).font('Helvetica-Bold').fillColor('#1e293b').text(t, { align: 'center' });
        doc.fontSize(11).font('Helvetica').fillColor('#0f172a');
        doc.moveDown(1.5);
      } else {
        doc.text(t, { 
          lineGap: 4, 
          paragraphGap: 10,
          align: 'justify' 
        });
      }
      count++;
    }

    // Add running headers and footers to all pages except the title page
    const range = doc.bufferedPageRange();
    for (let i = 1; i < range.count; i++) {
      doc.switchToPage(i);
      
      doc.save();
      // Disable auto page break while rendering header/footer if supported
      if (doc.page && doc.page.options) {
        doc.page.options.autoPageBreak = false;
      }
      
      const pageHeight = (doc.page && doc.page.height) || 841.89;

      doc.fontSize(9).font('Helvetica-Oblique').fillColor('#64748b');
      doc.text(title, 60, 40, { align: 'left' });
      doc.text(`Page ${i + 1}`, 60, pageHeight - 50, { align: 'right' });
      
      doc.restore();
    }

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

async function getPageCount(pdfPath) {
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
  const count = doc.numPages;
  doc.destroy();
  return count;
}

// ====== MAIN ======
async function main() {
  try {
    await connectForScript();

    // Build category map
    const CATEGORIES_TO_SEED = [
      { name: 'Fiction', description: 'Novels, short stories, and literary fiction' },
      { name: 'Science', description: 'Physics, chemistry, biology, and natural sciences' },
      { name: 'Mathematics', description: 'Algebra, calculus, statistics, and geometry' },
      { name: 'History', description: 'World history, civilizations, and historical events' },
      { name: 'Philosophy', description: 'Ethics, logic, metaphysics, and great thinkers' },
      { name: 'Self Help', description: 'Personal development, productivity, and motivation' },
      { name: 'Technology', description: 'Programming, computer science, and engineering' },
      { name: 'Economics', description: 'Microeconomics, macroeconomics, and finance' },
      { name: 'Psychology', description: 'Human behavior, mental health, and cognitive science' },
      { name: 'Literature', description: 'Poetry, drama, essays, and classic literature' },
      { name: 'Political Science', description: 'Government, politics, and international relations' },
      { name: 'Art & Culture', description: 'Visual arts, music, architecture, and culture' },
    ];

    for (const cat of CATEGORIES_TO_SEED) {
      let existing = await Category.findOne({ name: cat.name });
      if (!existing) {
        try {
          await Category.create(cat);
        } catch (_) {}
      }
    }

    const categories = await Category.find({});
    const categoryMap = {};
    categories.forEach((c) => { categoryMap[c.name] = c._id; });
    console.log(`Loaded ${categories.length} categories\n`);

    // ===== STEP 1: Generate covers for ALL existing books without covers =====
    console.log('--- Generating Covers for Existing Books ---');
    const booksWithoutCovers = await Book.find({ $or: [{ coverImage: '' }, { coverImage: null }, { coverImage: { $exists: false } }] });
    console.log(`Found ${booksWithoutCovers.length} books without covers`);

    for (const book of booksWithoutCovers) {
      const safeTitle = book.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
      const coverPath = path.join(COVERS_DIR, `${safeTitle}.png`);
      const catName = categories.find((c) => c._id.equals(book.category))?.name || '';

      generateCover(book.title, book.author, catName, coverPath);
      book.coverImage = `covers/${safeTitle}.png`;
      await book.save();
      console.log(`  [cover] ${book.title}`);
    }

    // ===== STEP 2: Seed more books =====
    console.log('\n--- Seeding More Books ---');
    let added = 0, skipped = 0, failed = 0;

    for (let i = 0; i < MORE_BOOKS.length; i++) {
      const bd = MORE_BOOKS[i];
      const progress = `[${i + 1}/${MORE_BOOKS.length}]`;

      // Force recreate to apply the new high-quality PDF layout
      await Book.deleteMany({ title: bd.title, author: bd.author });

      if (!categoryMap[bd.category]) { console.log(`  ${progress} [skip] No category: ${bd.category}`); failed++; continue; }

      const safeTitle = bd.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
      const txtPath = path.join(BOOKS_DIR, `${safeTitle}.txt`);
      const pdfPath = path.join(BOOKS_DIR, `${safeTitle}.pdf`);
      const coverPath = path.join(COVERS_DIR, `${safeTitle}.png`);

      try {
        console.log(`  ${progress} Downloading "${bd.title}"...`);
        await downloadFile(bd.url, txtPath);
        const text = fs.readFileSync(txtPath, 'utf-8');
        if (text.length < 500) { console.log(`  ${progress} [fail] Too short`); failed++; if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath); continue; }

        console.log(`  ${progress} Creating PDF + Cover...`);
        await createPdfFromText(text, pdfPath, bd.title, bd.author);
        if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath);

        // Generate cover
        generateCover(bd.title, bd.author, bd.category, coverPath);

        let totalPages = 50;
        try { totalPages = await getPageCount(pdfPath); } catch {}

        await Book.create({
          title: bd.title,
          author: bd.author,
          description: bd.description,
          category: categoryMap[bd.category],
          pdfFile: pdfPath,
          coverImage: `covers/${safeTitle}.png`,
          totalPages,
          previewPages: Math.min(10, Math.ceil(totalPages * 0.1)),
          isFree: true,
          price: 0,
          isPublished: true,
          language: 'en',
          textDirection: 'ltr',
        });

        console.log(`  ${progress} [done] "${bd.title}" (${totalPages}p)`);
        added++;
      } catch (err) {
        console.log(`  ${progress} [fail] "${bd.title}": ${err.message}`);
        failed++;
        [txtPath, pdfPath].forEach((f) => { if (fs.existsSync(f)) fs.unlinkSync(f); });
      }
    }

    console.log('\n--- Summary ---');
    console.log(`  Covers generated for existing books: ${booksWithoutCovers.length}`);
    console.log(`  New books added: ${added}`);
    console.log(`  Skipped: ${skipped}`);
    console.log(`  Failed: ${failed}`);
    console.log(`  Total books in DB: ${await Book.countDocuments()}`);
    console.log('\nDone!');
    await disconnectScript();
    process.exit(0);
  } catch (err) {
    console.error('Fatal:', err.message);
    try {
      await disconnectScript();
    } catch (_) {
      /* ignore */
    }
    process.exit(1);
  }
}

main();
