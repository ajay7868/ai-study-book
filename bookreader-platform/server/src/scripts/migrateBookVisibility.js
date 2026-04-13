/**
 * Migration: Add visibility field to existing books
 *
 * Run: node src/scripts/migrateBookVisibility.js
 */
const { connectForScript, disconnectScript } = require('./scriptMongo');
const Book = require('../models/Book');

const migrate = async () => {
  try {
    await connectForScript();

    // Find books without visibility field
    const books = await Book.find({ visibility: { $exists: false } });
    console.log(`Found ${books.length} books to migrate`);

    let updated = 0;
    for (const book of books) {
      book.visibility = book.isFree ? 'public_free' : 'public_paid';
      book.university = null;
      book.teacher = null;
      book.stream = null;
      book.semester = null;
      book.course = null;
      await book.save({ validateBeforeSave: false });
      updated++;
    }

    console.log(`Migrated ${updated} books`);
    await disconnectScript();
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    try {
      await disconnectScript();
    } catch (_) {
      /* ignore */
    }
    process.exit(1);
  }
};

migrate();
