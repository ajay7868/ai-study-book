import { useEffect } from 'react';
import { buildAbsoluteUrl, DEFAULT_SEO_KEYWORDS } from '../../utils/seo';

const SEO = ({
  title = 'StudyWithPathShala',
  description = 'StudyWithPathShala is an AI-powered ebook and online book platform for students to read ebooks, textbooks, notes, and study materials with smart learning tools.',
  keywords = DEFAULT_SEO_KEYWORDS,
  ogImage = '/og-image.png',
  ogType = 'website',
  url,
  robots = 'index, follow',
  jsonLd,
}) => {
  const trimmed = String(title).trim();
  const fullTitle =
    title === 'StudyWithPathShala'
      ? 'StudyWithPathShala - Read Books Online | Free & Paid Books for Students'
      : trimmed.endsWith('StudyWithPathShala')
        ? trimmed
        : `${trimmed} | StudyWithPathShala`;
  const canonicalUrl = buildAbsoluteUrl(url || window.location.pathname + window.location.search);
  const imageUrl = buildAbsoluteUrl(ogImage);

  useEffect(() => {
    // Title
    document.title = fullTitle;

    // Meta tags
    const setMeta = (name, content, property = false) => {
      const attr = property ? 'property' : 'name';
      let el = document.querySelector(`meta[${attr}="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('description', description);
    setMeta('keywords', keywords);
    setMeta('author', 'StudyWithPathShala');
    setMeta('robots', robots);

    // Open Graph
    setMeta('og:title', fullTitle, true);
    setMeta('og:description', description, true);
    setMeta('og:type', ogType, true);
    setMeta('og:url', canonicalUrl, true);
    setMeta('og:image', imageUrl, true);
    setMeta('og:site_name', 'StudyWithPathShala', true);
    setMeta('og:locale', 'en_IN', true);

    // Twitter Card
    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', fullTitle);
    setMeta('twitter:description', description);
    setMeta('twitter:image', imageUrl);

    // JSON-LD Structured Data
    let scriptEl = document.querySelector('#json-ld');
    if (jsonLd) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = 'json-ld';
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(jsonLd);
    } else if (scriptEl) {
      scriptEl.remove();
    }

    // Canonical URL
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [fullTitle, description, keywords, ogType, robots, canonicalUrl, imageUrl, jsonLd]);

  return null;
};

export default SEO;
