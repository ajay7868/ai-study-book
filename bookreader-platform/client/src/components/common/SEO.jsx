import { useEffect } from 'react';

const BASE_URL = 'https://studywithpathshala.com';

const SEO = ({
  title = 'StudyWithPathShala',
  description = 'Read books online for free. StudyWithPathShala is your digital pathshala for students to access textbooks, notes, and study materials.',
  keywords = 'online books, read books online, free books, student books, study materials, textbooks, StudyWithPathShala',
  ogImage = '/og-image.png',
  ogType = 'website',
  url,
  jsonLd,
}) => {
  const fullTitle = title === 'StudyWithPathShala'
    ? 'StudyWithPathShala - Read Books Online | Free & Paid Books for Students'
    : `${title} | StudyWithPathShala`;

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

    // Open Graph
    setMeta('og:title', fullTitle, true);
    setMeta('og:description', description, true);
    setMeta('og:type', ogType, true);
    setMeta('og:url', url || window.location.href, true);
    setMeta('og:image', ogImage.startsWith('http') ? ogImage : `${BASE_URL}${ogImage}`, true);
    setMeta('og:site_name', 'StudyWithPathShala', true);

    // Twitter Card
    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', fullTitle);
    setMeta('twitter:description', description);
    setMeta('twitter:image', ogImage.startsWith('http') ? ogImage : `${BASE_URL}${ogImage}`);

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
    canonical.href = url || window.location.href;
  }, [fullTitle, description, keywords, ogImage, ogType, url, jsonLd]);

  return null;
};

export default SEO;
