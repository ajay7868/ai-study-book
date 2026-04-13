/**
 * Seed Script: Downloads 50+ free public domain books and adds them to the platform.
 * Sources: Project Gutenberg, Open Library, and other legal free PDF sources.
 *
 * Usage: node src/scripts/seedBooks.js
 */

const { connectForScript, disconnectScript } = require('./scriptMongo');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const Category = require('../models/Category');
const Book = require('../models/Book');

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const BOOKS_DIR = path.join(UPLOAD_DIR, 'books');
const COVERS_DIR = path.join(UPLOAD_DIR, 'covers');

// Ensure directories exist
[BOOKS_DIR, COVERS_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ====== CATEGORIES ======
const CATEGORIES = [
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

// ====== FREE BOOKS (Public Domain / Legal Free PDFs) ======
// These are from Project Gutenberg and other public domain sources
const FREE_BOOKS = [
  // Fiction
  { title: 'Pride and Prejudice', author: 'Jane Austen', category: 'Fiction', url: 'https://www.gutenberg.org/files/1342/1342-0.txt', description: 'A classic romantic novel about the Bennet family, exploring themes of love, reputation, and class in Regency-era England. One of the most popular novels in English literature.' },
  { title: 'A Tale of Two Cities', author: 'Charles Dickens', category: 'Fiction', url: 'https://www.gutenberg.org/files/98/98-0.txt', description: 'Set during the French Revolution, this novel interweaves the lives of characters in London and Paris, exploring themes of sacrifice, resurrection, and social justice.' },
  { title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', category: 'Fiction', url: 'https://www.gutenberg.org/files/64317/64317-0.txt', description: 'A portrait of the Jazz Age in all its decadence and excess, exploring the American Dream through the mysterious millionaire Jay Gatsby.' },
  { title: 'Moby Dick', author: 'Herman Melville', category: 'Fiction', url: 'https://www.gutenberg.org/files/2701/2701-0.txt', description: 'The epic tale of Captain Ahab obsessive quest to hunt the great white whale Moby Dick. A masterpiece of American literature.' },
  { title: 'Frankenstein', author: 'Mary Shelley', category: 'Fiction', url: 'https://www.gutenberg.org/files/84/84-0.txt', description: 'The original science fiction novel about Victor Frankenstein and his creation. Explores themes of ambition, isolation, and the nature of humanity.' },
  { title: 'Dracula', author: 'Bram Stoker', category: 'Fiction', url: 'https://www.gutenberg.org/files/345/345-0.txt', description: 'The classic Gothic horror novel that introduced Count Dracula and established many conventions of vampire fiction.' },
  { title: 'Adventures of Huckleberry Finn', author: 'Mark Twain', category: 'Fiction', url: 'https://www.gutenberg.org/files/76/76-0.txt', description: 'A young boy and a runaway slave journey down the Mississippi River. Considered one of the Great American Novels.' },
  { title: 'Jane Eyre', author: 'Charlotte Bronte', category: 'Fiction', url: 'https://www.gutenberg.org/files/1260/1260-0.txt', description: 'The story of a strong-willed orphan who becomes a governess and falls in love with her employer, Mr. Rochester.' },
  { title: 'The Adventures of Sherlock Holmes', author: 'Arthur Conan Doyle', category: 'Fiction', url: 'https://www.gutenberg.org/files/1661/1661-0.txt', description: 'Twelve stories featuring the brilliant detective Sherlock Holmes and his companion Dr. Watson solving mysterious cases in Victorian London.' },
  { title: 'The War of the Worlds', author: 'H.G. Wells', category: 'Fiction', url: 'https://www.gutenberg.org/files/36/36-0.txt', description: 'Martians invade Earth in this pioneering science fiction novel that explores themes of imperialism and human vulnerability.' },

  // Literature & Poetry
  { title: 'The Complete Works of Shakespeare', author: 'William Shakespeare', category: 'Literature', url: 'https://www.gutenberg.org/files/100/100-0.txt', description: 'The complete collection of Shakespeare plays, sonnets, and poems — the foundation of English literature.' },
  { title: 'The Odyssey', author: 'Homer', category: 'Literature', url: 'https://www.gutenberg.org/files/1727/1727-0.txt', description: 'The epic Greek poem following Odysseus ten-year journey home after the Trojan War. One of the oldest works of Western literature.' },
  { title: 'The Divine Comedy', author: 'Dante Alighieri', category: 'Literature', url: 'https://www.gutenberg.org/files/8800/8800-0.txt', description: 'Dante journey through Hell, Purgatory, and Paradise. One of the greatest works of world literature.' },
  { title: 'Paradise Lost', author: 'John Milton', category: 'Literature', url: 'https://www.gutenberg.org/files/26/26-0.txt', description: 'The epic poem about the fall of man, the temptation of Adam and Eve, and the rebellion of Satan.' },
  { title: 'Leaves of Grass', author: 'Walt Whitman', category: 'Literature', url: 'https://www.gutenberg.org/files/1322/1322-0.txt', description: 'Whitman groundbreaking poetry collection celebrating democracy, nature, love, and the human body.' },

  // Philosophy
  { title: 'The Republic', author: 'Plato', category: 'Philosophy', url: 'https://www.gutenberg.org/files/1497/1497-0.txt', description: 'Plato foundational work on justice, the ideal state, and the nature of reality. Essential reading in Western philosophy.' },
  { title: 'Meditations', author: 'Marcus Aurelius', category: 'Philosophy', url: 'https://www.gutenberg.org/files/2680/2680-0.txt', description: 'Personal reflections of the Roman Emperor on Stoic philosophy. A timeless guide to self-improvement and resilience.' },
  { title: 'Beyond Good and Evil', author: 'Friedrich Nietzsche', category: 'Philosophy', url: 'https://www.gutenberg.org/files/4363/4363-0.txt', description: 'Nietzsche challenges traditional morality and explores the nature of truth, power, and the will.' },
  { title: 'The Art of War', author: 'Sun Tzu', category: 'Philosophy', url: 'https://www.gutenberg.org/files/132/132-0.txt', description: 'Ancient Chinese treatise on military strategy that has become essential reading for leaders in business and life.' },
  { title: 'Discourse on Method', author: 'Rene Descartes', category: 'Philosophy', url: 'https://www.gutenberg.org/files/59/59-0.txt', description: 'Descartes foundational work introducing "I think, therefore I am" and the scientific method of inquiry.' },

  // Science
  { title: 'On the Origin of Species', author: 'Charles Darwin', category: 'Science', url: 'https://www.gutenberg.org/files/1228/1228-0.txt', description: 'Darwin groundbreaking work on evolution by natural selection. Changed our understanding of life on Earth.' },
  { title: 'Principia Mathematica', author: 'Isaac Newton', category: 'Science', url: 'https://www.gutenberg.org/files/28233/28233-0.txt', description: 'Newton masterwork laying out the laws of motion and universal gravitation. Foundation of classical physics.' },
  { title: 'The Descent of Man', author: 'Charles Darwin', category: 'Science', url: 'https://www.gutenberg.org/files/2300/2300-0.txt', description: 'Darwin applies his theory of evolution to human beings, discussing sexual selection and human origins.' },
  { title: 'Relativity', author: 'Albert Einstein', category: 'Science', url: 'https://www.gutenberg.org/files/5001/5001-0.txt', description: 'Einstein own explanation of his Special and General theories of Relativity, written for a general audience.' },
  { title: 'The Chemical History of a Candle', author: 'Michael Faraday', category: 'Science', url: 'https://www.gutenberg.org/files/14474/14474-0.txt', description: 'Faraday famous Christmas lectures explaining chemistry and physics through the simple flame of a candle.' },

  // History
  { title: 'The History of the Peloponnesian War', author: 'Thucydides', category: 'History', url: 'https://www.gutenberg.org/files/7142/7142-0.txt', description: 'The definitive account of the war between Athens and Sparta. Considered the first rigorous work of history.' },
  { title: 'The Prince', author: 'Niccolo Machiavelli', category: 'History', url: 'https://www.gutenberg.org/files/1232/1232-0.txt', description: 'Machiavelli treatise on political power. A foundational text on leadership, strategy, and statecraft.' },
  { title: 'The Autobiography of Benjamin Franklin', author: 'Benjamin Franklin', category: 'History', url: 'https://www.gutenberg.org/files/20203/20203-0.txt', description: 'The life story of one of America founding fathers — inventor, diplomat, writer, and self-made man.' },
  { title: 'The Communist Manifesto', author: 'Karl Marx', category: 'History', url: 'https://www.gutenberg.org/files/61/61-0.txt', description: 'The political pamphlet that shaped world history, outlining the theory of class struggle and communism.' },
  { title: 'Common Sense', author: 'Thomas Paine', category: 'History', url: 'https://www.gutenberg.org/files/147/147-0.txt', description: 'The pamphlet that inspired the American Revolution, arguing for independence from Britain.' },

  // Economics & Political Science
  { title: 'The Wealth of Nations', author: 'Adam Smith', category: 'Economics', url: 'https://www.gutenberg.org/files/3300/3300-0.txt', description: 'The foundational text of modern economics, introducing concepts of free markets, division of labor, and the invisible hand.' },
  { title: 'On Liberty', author: 'John Stuart Mill', category: 'Political Science', url: 'https://www.gutenberg.org/files/34901/34901-0.txt', description: 'Mill defense of individual liberty against state interference. A cornerstone of liberal political philosophy.' },
  { title: 'Democracy in America', author: 'Alexis de Tocqueville', category: 'Political Science', url: 'https://www.gutenberg.org/files/815/815-0.txt', description: 'A Frenchman analysis of American democracy and society. Still relevant for understanding democratic systems.' },
  { title: 'Leviathan', author: 'Thomas Hobbes', category: 'Political Science', url: 'https://www.gutenberg.org/files/3207/3207-0.txt', description: 'Hobbes argument for a social contract and strong central authority. Foundational to political science.' },

  // Psychology & Self Help
  { title: 'The Interpretation of Dreams', author: 'Sigmund Freud', category: 'Psychology', url: 'https://www.gutenberg.org/files/38219/38219-0.txt', description: 'Freud groundbreaking work on dream analysis and the unconscious mind. Revolutionized psychology.' },
  { title: 'Walden', author: 'Henry David Thoreau', category: 'Self Help', url: 'https://www.gutenberg.org/files/205/205-0.txt', description: 'Thoreau account of simple living in nature. A guide to self-reliance, minimalism, and meaningful life.' },
  { title: 'Self-Reliance', author: 'Ralph Waldo Emerson', category: 'Self Help', url: 'https://www.gutenberg.org/files/16643/16643-0.txt', description: 'Emerson famous essay on individualism, nonconformity, and trusting yourself. Essential personal development reading.' },
  { title: 'The Analects', author: 'Confucius', category: 'Self Help', url: 'https://www.gutenberg.org/files/4094/4094-0.txt', description: 'The collected teachings of Confucius on ethics, morality, and how to live a virtuous life.' },
  { title: 'As a Man Thinketh', author: 'James Allen', category: 'Self Help', url: 'https://www.gutenberg.org/files/4507/4507-0.txt', description: 'A classic self-help book on the power of thought. Your mind shapes your reality and character.' },

  // Mathematics
  { title: 'Euclid Elements', author: 'Euclid', category: 'Mathematics', url: 'https://www.gutenberg.org/files/21076/21076-0.txt', description: 'The most influential mathematics textbook ever written. Foundation of geometry studied for over 2000 years.' },
  { title: 'A Mathematician Apology', author: 'G.H. Hardy', category: 'Mathematics', url: 'https://www.gutenberg.org/files/39713/39713-0.txt', description: 'Hardy personal account of what it means to be a mathematician. A beautiful essay on pure mathematics.' },

  // Technology
  { title: 'The Hacker Ethic', author: 'Pekka Himanen', category: 'Technology', url: 'https://www.gutenberg.org/files/46/46-0.txt', description: 'Understanding the philosophy behind hacker culture and the open-source movement.' },

  // Art & Culture
  { title: 'The Notebooks of Leonardo da Vinci', author: 'Leonardo da Vinci', category: 'Art & Culture', url: 'https://www.gutenberg.org/files/5000/5000-0.txt', description: 'The personal notebooks of the greatest Renaissance mind — covering art, science, engineering, and nature.' },
  { title: 'Lives of the Artists', author: 'Giorgio Vasari', category: 'Art & Culture', url: 'https://www.gutenberg.org/files/25326/25326-0.txt', description: 'Biographies of the greatest Italian Renaissance artists including Michelangelo, Raphael, and Leonardo.' },

  // More Fiction (to reach 50+)
  { title: 'The Picture of Dorian Gray', author: 'Oscar Wilde', category: 'Fiction', url: 'https://www.gutenberg.org/files/174/174-0.txt', description: 'A young man remains beautiful while his portrait ages. Wilde Gothic tale of vanity, corruption, and art.' },
  { title: 'Crime and Punishment', author: 'Fyodor Dostoevsky', category: 'Fiction', url: 'https://www.gutenberg.org/files/2554/2554-0.txt', description: 'A poor student commits murder and faces psychological torment. One of the greatest psychological novels ever written.' },
  { title: 'Anna Karenina', author: 'Leo Tolstoy', category: 'Fiction', url: 'https://www.gutenberg.org/files/1399/1399-0.txt', description: 'Tolstoy epic novel of love, family, and society in Imperial Russia. Opens with the famous line about happy and unhappy families.' },
  { title: 'The Count of Monte Cristo', author: 'Alexandre Dumas', category: 'Fiction', url: 'https://www.gutenberg.org/files/1184/1184-0.txt', description: 'An epic tale of revenge and redemption. A wrongly imprisoned man escapes, finds treasure, and systematically destroys his enemies.' },
  { title: 'Wuthering Heights', author: 'Emily Bronte', category: 'Fiction', url: 'https://www.gutenberg.org/files/768/768-0.txt', description: 'A passionate and destructive love story set on the Yorkshire moors. One of the greatest romantic novels.' },
  { title: 'Alice in Wonderland', author: 'Lewis Carroll', category: 'Fiction', url: 'https://www.gutenberg.org/files/11/11-0.txt', description: 'Alice falls down a rabbit hole into a fantastical world of absurdity. A beloved classic for all ages.' },
  { title: 'The Jungle Book', author: 'Rudyard Kipling', category: 'Fiction', url: 'https://www.gutenberg.org/files/236/236-0.txt', description: 'Stories of Mowgli, a boy raised by wolves in the Indian jungle. Adventures with Baloo, Bagheera, and Shere Khan.' },
  { title: 'Heart of Darkness', author: 'Joseph Conrad', category: 'Fiction', url: 'https://www.gutenberg.org/files/219/219-0.txt', description: 'A journey up the Congo River into the heart of Africa. A profound exploration of colonialism and human nature.' },
  { title: 'Little Women', author: 'Louisa May Alcott', category: 'Fiction', url: 'https://www.gutenberg.org/files/514/514-0.txt', description: 'The story of the four March sisters growing up during the Civil War. A timeless tale of family, love, and ambition.' },
  { title: 'Treasure Island', author: 'Robert Louis Stevenson', category: 'Fiction', url: 'https://www.gutenberg.org/files/120/120-0.txt', description: 'The ultimate pirate adventure. Young Jim Hawkins finds a treasure map and sets sail with the infamous Long John Silver.' },
];

// ====== HELPER: Download file ======
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(destPath);

    const makeRequest = (requestUrl, redirects = 0) => {
      if (redirects > 5) return reject(new Error('Too many redirects'));

      client.get(requestUrl, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          file.close();
          fs.unlinkSync(destPath);
          const newFile = fs.createWriteStream(destPath);
          const redirectClient = res.headers.location.startsWith('https') ? https : http;
          redirectClient.get(res.headers.location, (redirectRes) => {
            redirectRes.pipe(newFile);
            newFile.on('finish', () => { newFile.close(); resolve(); });
          }).on('error', reject);
          return;
        }
        if (res.statusCode !== 200) {
          file.close();
          fs.unlinkSync(destPath);
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        res.pipe(file);
        file.on('finish', () => { file.close(); resolve(); });
      }).on('error', (err) => {
        file.close();
        if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
        reject(err);
      });
    };

    makeRequest(url);
  });
}

// ====== HELPER: Create simple PDF from text ======
async function createPdfFromText(text, outputPath, title, author) {
  // Use a simple approach: write text content that the reader can display
  // We'll create a minimal valid PDF
  const PDFDocument = require('pdfkit');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 60, bottom: 60, left: 50, right: 50 },
      info: { Title: title, Author: author },
    });

    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    // Title page
    doc.fontSize(28).font('Helvetica-Bold').text(title, { align: 'center' });
    doc.moveDown(1);
    doc.fontSize(16).font('Helvetica').fillColor('#666').text(`by ${author}`, { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(10).fillColor('#999').text('Available free on StudyWithPathShala', { align: 'center' });
    doc.addPage();

    // Content pages
    const lines = text.split('\n').filter((l) => l.trim());
    doc.fontSize(11).font('Helvetica').fillColor('#333');

    let lineCount = 0;
    for (const line of lines) {
      if (lineCount > 5000) break; // Cap at ~100 pages

      const trimmed = line.trim();
      if (!trimmed) continue;

      // Check if it's a heading (ALL CAPS or short)
      if (trimmed === trimmed.toUpperCase() && trimmed.length < 60 && trimmed.length > 3) {
        doc.moveDown(0.5);
        doc.fontSize(14).font('Helvetica-Bold').text(trimmed);
        doc.fontSize(11).font('Helvetica');
        doc.moveDown(0.3);
      } else {
        doc.text(trimmed, { lineGap: 3 });
      }

      lineCount++;

      // Add page break if near bottom
      if (doc.y > 700) {
        doc.addPage();
      }
    }

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

// ====== HELPER: Get page count ======
async function getPageCount(pdfPath) {
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await pdfjsLib.getDocument({ data }).promise;
  const count = doc.numPages;
  doc.destroy();
  return count;
}

// ====== MAIN SEED FUNCTION ======
async function seedBooks() {
  try {
    await connectForScript();

    // 1. Seed categories
    console.log('--- Seeding Categories ---');
    const categoryMap = {};
    for (const cat of CATEGORIES) {
      try {
        const existing = await Category.findOne({ name: cat.name });
        if (existing) {
          categoryMap[cat.name] = existing._id;
          console.log(`  [exists] ${cat.name}`);
        } else {
          const created = await Category.create(cat);
          categoryMap[cat.name] = created._id;
          console.log(`  [created] ${cat.name}`);
        }
      } catch (err) {
        // Handle slug collision - find existing by slug
        const slugify = require('slugify');
        const slug = slugify(cat.name, { lower: true, strict: true });
        const bySlug = await Category.findOne({ slug });
        if (bySlug) {
          categoryMap[cat.name] = bySlug._id;
          console.log(`  [matched] ${cat.name}`);
        } else {
          console.log(`  [error] ${cat.name}: ${err.message}`);
        }
      }
    }

    // 2. Seed books
    console.log('\n--- Seeding Books ---');
    let successCount = 0;
    let skipCount = 0;
    let failCount = 0;

    for (let i = 0; i < FREE_BOOKS.length; i++) {
      const bookData = FREE_BOOKS[i];
      const progress = `[${i + 1}/${FREE_BOOKS.length}]`;

      // Check if already exists
      const existing = await Book.findOne({ title: bookData.title, author: bookData.author });
      if (existing) {
        console.log(`  ${progress} [skip] "${bookData.title}" already exists`);
        skipCount++;
        continue;
      }

      const safeTitle = bookData.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
      const txtPath = path.join(BOOKS_DIR, `${safeTitle}.txt`);
      const pdfPath = path.join(BOOKS_DIR, `${safeTitle}.pdf`);

      try {
        // Download text
        console.log(`  ${progress} Downloading "${bookData.title}"...`);
        await downloadFile(bookData.url, txtPath);

        const text = fs.readFileSync(txtPath, 'utf-8');
        if (text.length < 500) {
          console.log(`  ${progress} [fail] Too short, skipping`);
          failCount++;
          if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath);
          continue;
        }

        // Convert to PDF
        console.log(`  ${progress} Creating PDF...`);
        await createPdfFromText(text, pdfPath, bookData.title, bookData.author);

        // Clean up txt
        if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath);

        // Get page count
        let totalPages = 50; // default
        try {
          totalPages = await getPageCount(pdfPath);
        } catch { /* use default */ }

        // Create book record
        await Book.create({
          title: bookData.title,
          author: bookData.author,
          description: bookData.description,
          category: categoryMap[bookData.category],
          pdfFile: pdfPath,
          totalPages,
          previewPages: Math.min(10, Math.ceil(totalPages * 0.1)),
          isFree: true,
          price: 0,
          isPublished: true,
          language: 'en',
          textDirection: 'ltr',
        });

        console.log(`  ${progress} [done] "${bookData.title}" (${totalPages} pages)`);
        successCount++;
      } catch (err) {
        console.log(`  ${progress} [fail] "${bookData.title}": ${err.message}`);
        failCount++;
        if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath);
        if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
      }
    }

    console.log('\n--- Summary ---');
    console.log(`  Categories: ${CATEGORIES.length}`);
    console.log(`  Books added: ${successCount}`);
    console.log(`  Books skipped (already exist): ${skipCount}`);
    console.log(`  Books failed: ${failCount}`);
    console.log(`  Total books in DB: ${await Book.countDocuments()}`);
    console.log('\nDone!');

    await disconnectScript();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error.message);
    try {
      await disconnectScript();
    } catch (_) {
      /* ignore */
    }
    process.exit(1);
  }
}

seedBooks();
