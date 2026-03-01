const express = require('express');
const router = express.Router();
const Book = require('../models/Book');
const Category = require('../models/Category');
const asyncHandler = require('../utils/asyncHandler');

const BASE_URL = process.env.CLIENT_URL || 'https://studywithpathshala.com';

router.get('/sitemap.xml', asyncHandler(async (req, res) => {
  const [books, categories] = await Promise.all([
    Book.find({ isPublished: true }).select('_id updatedAt').lean(),
    Category.find({ isActive: true }).select('_id').lean(),
  ]);

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${BASE_URL}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>${BASE_URL}/books</loc><changefreq>daily</changefreq><priority>0.9</priority></url>
  <url><loc>${BASE_URL}/pricing</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`;

  for (const cat of categories) {
    xml += `\n  <url><loc>${BASE_URL}/books?category=${cat._id}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`;
  }

  for (const book of books) {
    const lastmod = book.updatedAt ? book.updatedAt.toISOString().split('T')[0] : '';
    xml += `\n  <url><loc>${BASE_URL}/books/${book._id}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<changefreq>monthly</changefreq><priority>0.8</priority></url>`;
  }

  xml += '\n</urlset>';

  res.set('Content-Type', 'application/xml');
  res.send(xml);
}));

module.exports = router;
