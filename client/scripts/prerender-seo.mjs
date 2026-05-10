/**
 * Post-build: write route-specific index.html copies with SEO tags + JSON-LD
 * so crawlers and link previews see correct metadata without waiting for JS.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  PRERENDER_PUBLIC_PATHS,
  getPublicSeoForPath,
  buildPublicPageJsonLd,
  buildHomePageJsonLd,
  SEO_SITE_URL_DEFAULT,
} from '../src/utils/seoPublicMetadata.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const templatePath = path.join(distDir, 'index.html');

const siteUrl = (
  process.env.VITE_SITE_URL ||
  process.env.CLIENT_URL ||
  SEO_SITE_URL_DEFAULT
).replace(/\/$/, '');

function escAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function fullTitleFromMeta(meta) {
  if (!meta) return 'StudyWithPathShala';
  const t = meta.title.trim();
  // Home uses a single branded title; other entries often already end with "| StudyWithPathShala".
  if (meta.path === '/') return t;
  if (t.endsWith('StudyWithPathShala')) return t;
  return `${t} | StudyWithPathShala`;
}

function transformHtml(html, routePath) {
  const meta = getPublicSeoForPath(routePath, siteUrl);
  if (!meta) throw new Error(`No public SEO metadata for ${routePath}`);

  const fullTitle = fullTitleFromMeta(meta);
  const canonical = meta.canonical;
  const ogImage = `${siteUrl}/og-image.png`;
  const jsonLd =
    routePath === '/' ? buildHomePageJsonLd(siteUrl) : buildPublicPageJsonLd(routePath, siteUrl);

  let out = html;

  out = out.replace(/\s*<link rel="canonical"[^>]*>\s*/gi, '');
  out = out.replace(
    /\s*<script type="application\/ld\+json" id="seo-prerender-jsonld">[\s\S]*?<\/script>\s*/gi,
    ''
  );

  out = out.replace(/<title>[^<]*<\/title>/, `<title>${escHtml(fullTitle)}</title>`);

  out = out.replace(
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${escAttr(meta.description)}" />`
  );

  if (meta.keywords) {
    if (/<meta name="keywords" content="[^"]*" \/>/.test(out)) {
      out = out.replace(
        /<meta name="keywords" content="[^"]*" \/>/,
        `<meta name="keywords" content="${escAttr(meta.keywords)}" />`
      );
    }
  }

  out = out.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${escAttr(fullTitle)}" />`
  );
  out = out.replace(
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${escAttr(meta.description)}" />`
  );
  out = out.replace(
    /<meta property="og:url" content="[^"]*" \/>/,
    `<meta property="og:url" content="${escAttr(canonical)}" />`
  );
  out = out.replace(
    /<meta property="og:image" content="[^"]*" \/>/,
    `<meta property="og:image" content="${escAttr(ogImage)}" />`
  );

  if (!/<meta name="twitter:title"/.test(out)) {
    out = out.replace(
      /(<meta name="twitter:card" content="[^"]*" \/>)/,
      `$1
    <meta name="twitter:title" content="${escAttr(fullTitle)}" />
    <meta name="twitter:description" content="${escAttr(meta.description)}" />
    <meta name="twitter:image" content="${escAttr(ogImage)}" />`
    );
  } else {
    out = out.replace(
      /<meta name="twitter:title" content="[^"]*" \/>/,
      `<meta name="twitter:title" content="${escAttr(fullTitle)}" />`
    );
    out = out.replace(
      /<meta name="twitter:description" content="[^"]*" \/>/,
      `<meta name="twitter:description" content="${escAttr(meta.description)}" />`
    );
    out = out.replace(
      /<meta name="twitter:image" content="[^"]*" \/>/,
      `<meta name="twitter:image" content="${escAttr(ogImage)}" />`
    );
  }

  const tail = `    <link rel="canonical" href="${escAttr(canonical)}" />
    <script type="application/ld+json" id="seo-prerender-jsonld">${JSON.stringify(jsonLd)}</script>
`;
  out = out.replace('</head>', `${tail}</head>`);

  return out;
}

function writeForRoute(originalHtml, routePath) {
  const html = transformHtml(originalHtml, routePath);

  if (routePath === '/') {
    fs.writeFileSync(templatePath, html, 'utf8');
    return;
  }

  const dir = path.join(distDir, routePath.replace(/^\//, ''));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

function main() {
  if (!fs.existsSync(templatePath)) {
    console.error('prerender-seo: dist/index.html not found. Run vite build first.');
    process.exit(1);
  }

  const original = fs.readFileSync(templatePath, 'utf8');

  for (const p of PRERENDER_PUBLIC_PATHS) {
    writeForRoute(original, p);
    console.log('prerender-seo:', p);
  }
}

main();
