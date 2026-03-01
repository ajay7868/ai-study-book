const mongoose = require('mongoose');
const Book = require('../models/Book');

/**
 * Find a book by slug or ObjectId.
 * Slug-first lookup for clean URLs, ObjectId fallback for backward compatibility.
 */
const findBookBySlugOrId = async (identifier, selectFields) => {
  const isObjectId = mongoose.Types.ObjectId.isValid(identifier);

  let query;
  if (isObjectId) {
    // Try by ID first for backward compatibility
    query = Book.findById(identifier);
  } else {
    query = Book.findOne({ slug: identifier });
  }

  if (selectFields) {
    query = query.select(selectFields);
  }

  let book = await query;

  // If not found by ID, try slug as fallback
  if (!book && isObjectId) {
    book = await Book.findOne({ slug: identifier });
    if (selectFields && book) {
      book = await Book.findOne({ slug: identifier }).select(selectFields);
    }
  }

  return book;
};

module.exports = { findBookBySlugOrId };
