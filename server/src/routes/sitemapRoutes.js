const express = require('express');
const router = express.Router();
const Book = require('../models/Book');
const Category = require('../models/Category');
const asyncHandler = require('../utils/asyncHandler');

const BASE_URL = (process.env.CLIENT_URL || 'https://studypathshala.com').replace(/\/$/, '');

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const urlNode = ({ loc, changefreq, priority, lastmod }) => {
  const lastmodNode = lastmod ? `<lastmod>${lastmod}</lastmod>` : '';
  return `  <url><loc>${escapeXml(loc)}</loc>${lastmodNode}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
};

const staticLastmod = () => new Date().toISOString().split('T')[0];

router.get('/sitemap.xml', asyncHandler(async (req, res) => {
  const [books, categories] = await Promise.all([
    Book.find({
      isPublished: true,
      $or: [
        { visibility: { $ne: 'private' } },
        { visibility: { $exists: false } },
      ],
    }).select('_id slug updatedAt').lean(),
    Category.find({ isActive: true }).select('_id slug').lean(),
  ]);

  const lm = staticLastmod();
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNode({ loc: `${BASE_URL}/`, changefreq: 'daily', priority: '1.0', lastmod: lm })}
${urlNode({ loc: `${BASE_URL}/books`, changefreq: 'daily', priority: '0.9', lastmod: lm })}
${urlNode({ loc: `${BASE_URL}/pricing`, changefreq: 'weekly', priority: '0.8', lastmod: lm })}
${urlNode({ loc: `${BASE_URL}/sell-books`, changefreq: 'weekly', priority: '0.8', lastmod: lm })}
${urlNode({ loc: `${BASE_URL}/university-onboarding`, changefreq: 'weekly', priority: '0.8', lastmod: lm })}`;

  for (const cat of categories) {
    xml += `\n${urlNode({
      loc: `${BASE_URL}/books?category=${encodeURIComponent(cat.slug || cat._id.toString())}`,
      changefreq: 'weekly',
      priority: '0.7',
    })}`;
  }

  for (const book of books) {
    const lastmod = book.updatedAt ? book.updatedAt.toISOString().split('T')[0] : '';
    xml += `\n${urlNode({
      loc: `${BASE_URL}/books/${encodeURIComponent(book.slug || book._id.toString())}`,
      lastmod,
      changefreq: 'monthly',
      priority: '0.8',
    })}`;
  }

  xml += '\n</urlset>';

  res.set('Content-Type', 'application/xml');
  res.send(xml);
}));

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send([
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /vendor',
    'Disallow: /teacher',
    'Disallow: /read',
    `Sitemap: ${BASE_URL}/sitemap.xml`,
    '',
  ].join('\n'));
});

module.exports = router;
