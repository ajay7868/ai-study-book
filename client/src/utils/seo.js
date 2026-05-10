export {
  SEO_SITE_URL_DEFAULT,
  PUBLIC_SEO_BY_PATH,
  getPublicSeoForPath,
  buildPublicPageJsonLd,
  buildHomePageJsonLd,
  getFaqGraphEntityForPath,
  PRERENDER_PUBLIC_PATHS,
} from './seoPublicMetadata.js';

export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://studypathshala.com').replace(/\/$/, '');

export const DEFAULT_SEO_KEYWORDS = [
  'ebook platform',
  'best book platform',
  'AI book platform',
  'book platform with AI',
  'online ebook reader',
  'read ebooks online',
  'digital book platform',
  'online book library',
  'student ebook platform',
  'university ebook platform',
  'vendor book platform',
  'sell books online',
  'university onboarding',
  'publisher platform',
  'AI study assistant',
  'AI reading app',
  'textbook reader',
  'free ebooks',
  'online textbooks',
  'study materials',
  'StudyWithPathShala',
].join(', ');

export const buildAbsoluteUrl = (path = '/') => {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

export const getBookPath = (book) => `/books/${book?.slug || book?._id || ''}`;

export const getCategoryPath = (category) => `/books?category=${encodeURIComponent(category?.slug || category?._id || '')}`;

export const getPlainTextExcerpt = (text = '', maxLength = 155) => {
  const normalized = String(text).replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trim()}...`;
};
