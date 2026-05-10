/**
 * Shared SEO metadata for public routes (used by React pages + post-build prerender).
 * No import.meta — safe to import from Node prerender scripts.
 */
export const SEO_SITE_URL_DEFAULT = 'https://studypathshala.com';

/** @typedef {{ title: string; description: string; keywords?: string; faq: { question: string; answer: string }[] }} PublicSeoEntry */

/** @type {Record<string, PublicSeoEntry>} */
export const PUBLIC_SEO_BY_PATH = {
  '/': {
    title: 'StudyWithPathShala - Read Books Online | AI Ebook Platform for Students',
    description:
      'StudyWithPathShala is an AI-powered ebook platform and online book library for students. Read ebooks, textbooks, free books, notes, and study materials with highlights, quizzes, flashcards, and an AI study assistant.',
    keywords:
      'ebook platform, best book platform, AI book platform, online ebook reader, StudyWithPathShala, student ebook platform',
    faq: [
      {
        question: 'What is StudyWithPathShala?',
        answer:
          'StudyWithPathShala is an online book and ebook platform for students. You can read textbooks, notes, and study materials in the browser with AI-powered study tools like highlights, notes, quizzes, and summaries.',
      },
      {
        question: 'Can I read ebooks for free?',
        answer:
          'Yes. The library includes free ebooks and paid books. Browse by category, search by title or author, or use AI mood search when signed in.',
      },
      {
        question: 'How does the AI study assistant help?',
        answer:
          'The reader includes AI features to help you understand chapters: ask questions, get summaries, and study faster alongside your highlights and bookmarks.',
      },
    ],
  },
  '/books': {
    title: 'Browse Books Online | Ebooks & Textbooks | StudyWithPathShala',
    description:
      'Browse ebooks, free books, paid books, textbooks, notes, and study materials on StudyWithPathShala. Search by title, author, category, or mood and read in your browser.',
    keywords:
      'browse ebooks online, online textbook library, free ebooks, AI book search, StudyWithPathShala',
    faq: [
      {
        question: 'How do I find books on StudyWithPathShala?',
        answer:
          'Use the search bar, filter by category or free/paid, or try AI mood search when logged in. Each book has a dedicated page with preview, reviews, and purchase options.',
      },
      {
        question: 'Are books available as ebooks only?',
        answer:
          'Books are read online in our secure reader. You get progress tracking, notes, highlights, and optional audio-style study features depending on the title.',
      },
    ],
  },
  '/pricing': {
    title: 'Pricing Plans | StudyWithPathShala Subscriptions',
    description:
      'Choose a StudyWithPathShala plan for unlimited access to ebooks, online textbooks, free and paid books, and AI-powered study tools for students.',
    keywords: 'ebook subscription, online books subscription, StudyWithPathShala pricing, unlimited books',
    faq: [
      {
        question: 'What do subscription plans include?',
        answer:
          'Plans are designed to unlock broader access to the catalog and premium study features. Compare plans on this page for the latest benefits and pricing.',
      },
      {
        question: 'Can I cancel my subscription?',
        answer:
          'You can manage your subscription from your account after purchase. See the pricing page for plan intervals and details.',
      },
    ],
  },
  '/sell-books': {
    title: 'Sell Books Online | Vendor Onboarding | StudyWithPathShala',
    description:
      'Sell ebooks, textbooks, notes, and study materials online with StudyWithPathShala. Authors, publishers, and vendors can onboard and reach students through an AI-powered book platform.',
    keywords:
      'sell books online, vendor onboarding, publisher platform, author platform, upload ebooks, StudyWithPathShala',
    faq: [
      {
        question: 'Who can register as a vendor?',
        answer:
          'Authors, publishers, and other sellers can apply. After admin approval you can upload books, set pricing, and earn from sales on the platform.',
      },
      {
        question: 'What is the revenue share?',
        answer:
          'Vendors earn a competitive share on each sale. Exact terms are shown during onboarding and in your vendor dashboard after approval.',
      },
    ],
  },
  '/university-onboarding': {
    title: 'University Ebook Platform Onboarding | StudyWithPathShala',
    description:
      'Onboard your university or institution on StudyWithPathShala to share private ebooks, textbooks, course books, notes, and AI-powered study materials with enrolled students.',
    keywords:
      'university ebook platform, university onboarding, institution LMS books, private course materials, StudyWithPathShala',
    faq: [
      {
        question: 'How do universities onboard?',
        answer:
          'Register as an institution vendor, complete verification, then use curriculum, teachers, and invite-code tools to distribute private or public materials to students.',
      },
      {
        question: 'How do students access university books?',
        answer:
          'Students join with an invite code from their university to unlock private titles alongside the public catalog.',
      },
    ],
  },
};

/**
 * @param {string} path - pathname e.g. '/' or '/books'
 * @param {string} [siteUrl]
 * @returns {PublicSeoEntry & { path: string; canonical: string }}
 */
export function getPublicSeoForPath(path, siteUrl = SEO_SITE_URL_DEFAULT) {
  const normalized = path === '' ? '/' : path.startsWith('/') ? path : `/${path}`;
  const entry = PUBLIC_SEO_BY_PATH[normalized];
  if (!entry) return null;
  const base = siteUrl.replace(/\/$/, '');
  return {
    path: normalized,
    canonical: `${base}${normalized === '/' ? '/' : normalized}`,
    ...entry,
  };
}

/**
 * @param {string} path
 * @param {string} [siteUrl]
 * @returns {object|null} JSON-LD graph root object with @context
 */
function buildFaqPageEntity(meta) {
  if (!meta?.faq?.length) return null;
  return {
    '@type': 'FAQPage',
    mainEntity: meta.faq.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function buildPublicPageJsonLd(path, siteUrl = SEO_SITE_URL_DEFAULT) {
  const meta = getPublicSeoForPath(path, siteUrl);
  if (!meta) return null;

  const webPage = {
    '@type': 'WebPage',
    name: meta.title,
    description: meta.description,
    url: meta.canonical,
  };

  const faqPage = buildFaqPageEntity(meta);
  const graph = [webPage, faqPage].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

/**
 * Home: WebSite + SearchAction + WebPage + FAQ for `/`.
 * @param {string} [siteUrl]
 */
export function buildHomePageJsonLd(siteUrl = SEO_SITE_URL_DEFAULT) {
  const base = siteUrl.replace(/\/$/, '');
  const meta = getPublicSeoForPath('/', siteUrl);
  const publicGraph = buildPublicPageJsonLd('/', siteUrl)?.['@graph'] || [];
  const webSite = {
    '@type': 'WebSite',
    name: 'StudyWithPathShala',
    url: base,
    description: meta?.description || PUBLIC_SEO_BY_PATH['/'].description,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${base}/books?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [webSite, ...publicGraph],
  };
}

/**
 * FAQPage JSON-LD only (for merging with CollectionPage, etc.).
 * @param {string} path
 * @param {string} [siteUrl]
 */
export function buildFaqPageJsonLd(path, siteUrl = SEO_SITE_URL_DEFAULT) {
  const meta = getPublicSeoForPath(path, siteUrl);
  const entity = buildFaqPageEntity(meta);
  if (!entity) return null;
  return {
    '@context': 'https://schema.org',
    ...entity,
  };
}

/** Paths that receive static prerender HTML (must match nginx SPA routes). */
export const PRERENDER_PUBLIC_PATHS = ['/', '/books', '/pricing', '/sell-books', '/university-onboarding'];

/**
 * FAQPage entity for @graph merge, or null.
 * @param {string} path
 * @param {string} [siteUrl]
 */
export function getFaqGraphEntityForPath(path, siteUrl = SEO_SITE_URL_DEFAULT) {
  return buildFaqPageEntity(getPublicSeoForPath(path, siteUrl));
}
