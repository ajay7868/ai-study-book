/**
 * EPUB 2/3 → layout blocks. The table of contents (EPUB3 nav or EPUB2 NCX)
 * becomes outline markers placed where each target starts in the spine.
 */
const posix = require('path').posix;
const JSZip = require('jszip');
const { parseDocument, DomUtils } = require('htmlparser2');
const ConversionError = require('./conversionError');

const LIMITS = {
  MAX_ENTRIES: 20000,
  MAX_ENTRY_BYTES: 64 * 1024 * 1024,
  MAX_TOTAL_BYTES: 400 * 1024 * 1024,
  MAX_TEXT_CHARS: 40 * 1024 * 1024,
  MAX_IMAGES: 500,
  MAX_IMAGE_BYTES: 10 * 1024 * 1024,
};

const BLOCK_TAGS = new Set([
  'p', 'div', 'section', 'article', 'header', 'footer', 'aside', 'nav', 'main', 'blockquote',
  'li', 'dt', 'dd', 'figure', 'figcaption', 'address', 'center', 'ul', 'ol', 'dl', 'table',
  'thead', 'tbody', 'tfoot', 'tr', 'caption', 'body', 'hgroup',
]);
const SKIP_TAGS = new Set(['script', 'style', 'head', 'title', 'noscript', 'math', 'template', 'iframe', 'object', 'audio', 'video']);
const BOLD_TAGS = new Set(['b', 'strong', 'th']);
const ITALIC_TAGS = new Set(['i', 'em', 'cite', 'var', 'dfn']);

const IMAGE_MAGIC = [
  { type: 'jpeg', ext: '.jpg', mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: 'png', ext: '.png', mime: 'image/png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { type: 'gif', ext: '.gif', mime: 'image/gif', test: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  {
    type: 'webp', ext: '.webp', mime: 'image/webp',
    test: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
];

const sniffImage = (buf) => (buf && buf.length > 12 ? IMAGE_MAGIC.find((m) => m.test(buf)) || null : null);

const localName = (name) => String(name || '').split(':').pop().toLowerCase();
const isElement = (node) => node && (node.type === 'tag' || node.type === 'script' || node.type === 'style');
const childElements = (node) => (node?.children || []).filter(isElement);
const findAll = (root, name) => DomUtils.findAll((el) => localName(el.name) === name, root?.children || []);
const findOne = (root, name) => DomUtils.findOne((el) => localName(el.name) === name, root?.children || [], true);
const textOf = (node) => DomUtils.textContent(node || []).replace(/\s+/g, ' ').trim();
const attr = (el, name) => {
  if (!el?.attribs) return undefined;
  if (el.attribs[name] !== undefined) return el.attribs[name];
  const key = Object.keys(el.attribs).find((k) => localName(k) === name);
  return key ? el.attribs[key] : undefined;
};

function resolveHref(baseFile, href) {
  const raw = String(href || '').trim();
  if (!raw || /^[a-z][a-z0-9+.-]*:/i.test(raw)) return { file: null, fragment: '' };
  const [pathPart, fragment = ''] = raw.split('#');
  let decoded = pathPart;
  try { decoded = decodeURIComponent(pathPart); } catch { /* keep raw */ }
  const file = decoded ? posix.normalize(posix.join(posix.dirname(baseFile), decoded)).replace(/^\/+/, '') : baseFile;
  let frag = fragment;
  try { frag = decodeURIComponent(fragment); } catch { /* keep raw */ }
  return { file, fragment: frag };
}

class EpubArchive {
  constructor(zip) {
    this.zip = zip;
    this.used = 0;
    this.byLowerName = new Map(Object.keys(zip.files).map((n) => [n.toLowerCase(), n]));
  }

  entry(name) {
    if (!name) return null;
    return this.zip.file(name) || this.zip.file(this.byLowerName.get(name.toLowerCase()) || '') || null;
  }

  read(name) {
    const entry = this.entry(name);
    if (!entry) return Promise.resolve(null);
    const declared = entry._data?.uncompressedSize;
    if (declared > LIMITS.MAX_ENTRY_BYTES) {
      return Promise.reject(new ConversionError('EPUB contains an entry that is too large to convert'));
    }
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      let settled = false;
      const stream = entry.internalStream('nodebuffer');
      stream
        .on('data', (chunk) => {
          if (settled) return;
          size += chunk.length;
          this.used += chunk.length;
          if (size > LIMITS.MAX_ENTRY_BYTES || this.used > LIMITS.MAX_TOTAL_BYTES) {
            settled = true;
            stream.pause();
            reject(new ConversionError('EPUB is too large to convert once decompressed'));
            return;
          }
          chunks.push(chunk);
        })
        .on('error', () => {
          if (settled) return;
          settled = true;
          reject(new ConversionError('Invalid EPUB file. An archive entry is corrupt.'));
        })
        .on('end', () => {
          if (settled) return;
          settled = true;
          resolve(Buffer.concat(chunks));
        })
        .resume();
    });
  }

  async readText(name) {
    const buf = await this.read(name);
    if (!buf) return null;
    if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf.subarray(2));
    if (buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder('utf-16be').decode(buf.subarray(2));
    return new TextDecoder('utf-8').decode(buf).replace(/^\uFEFF/, '');
  }
}

async function openArchive(buffer) {
  let zip;
  try {
    zip = await JSZip.loadAsync(buffer, { checkCRC32: false });
  } catch {
    throw new ConversionError('Invalid EPUB file. The archive is corrupt or not a zip file.');
  }
  if (Object.keys(zip.files).length > LIMITS.MAX_ENTRIES) {
    throw new ConversionError('EPUB has too many files to convert');
  }
  const archive = new EpubArchive(zip);
  const mimetype = await archive.readText('mimetype');
  if (!mimetype || mimetype.trim() !== 'application/epub+zip') {
    throw new ConversionError('Invalid EPUB file. Missing "application/epub+zip" mimetype entry.');
  }
  return archive;
}

async function readPackage(archive) {
  const containerXml = await archive.readText('META-INF/container.xml');
  if (!containerXml) throw new ConversionError('Invalid EPUB file. META-INF/container.xml is missing.');
  const container = parseDocument(containerXml, { xmlMode: true });
  const rootfiles = findAll(container, 'rootfile');
  const rootfile = rootfiles.find((r) => attr(r, 'media-type') === 'application/oebps-package+xml') || rootfiles[0];
  const opfPath = attr(rootfile, 'full-path');
  const opfXml = opfPath ? await archive.readText(opfPath) : null;
  if (!opfXml) throw new ConversionError('Invalid EPUB file. Package document (OPF) is missing.');

  const opf = parseDocument(opfXml, { xmlMode: true });
  const metadata = findOne(opf, 'metadata');
  const manifest = new Map();
  for (const item of findAll(findOne(opf, 'manifest'), 'item')) {
    const id = attr(item, 'id');
    if (!id) continue;
    manifest.set(id, {
      id,
      path: resolveHref(opfPath, attr(item, 'href')).file,
      mediaType: String(attr(item, 'media-type') || '').toLowerCase(),
      properties: String(attr(item, 'properties') || '').split(/\s+/),
    });
  }
  const spineEl = findOne(opf, 'spine');
  const spine = findAll(spineEl, 'itemref')
    .filter((ref) => attr(ref, 'linear') !== 'no')
    .map((ref) => manifest.get(attr(ref, 'idref')))
    .filter((item) => item && /x?html/.test(item.mediaType));

  const coverMetaId = findAll(metadata, 'meta').find((m) => attr(m, 'name') === 'cover');
  return {
    opfPath,
    manifest,
    spine,
    tocId: attr(spineEl, 'toc'),
    coverId: coverMetaId ? attr(coverMetaId, 'content') : null,
    title: textOf(findOne(metadata, 'title')),
    author: textOf(findOne(metadata, 'creator')),
    language: textOf(findOne(metadata, 'language')),
  };
}

async function assertNotEncrypted(archive, pkg) {
  const xml = await archive.readText('META-INF/encryption.xml');
  if (!xml) return;
  const doc = parseDocument(xml, { xmlMode: true });
  const encrypted = new Set(findAll(doc, 'cipherreference').map((c) => resolveHref('', attr(c, 'uri')).file));
  if (pkg.spine.some((item) => encrypted.has(item.path))) {
    throw new ConversionError('DRM-protected EPUB files are not supported. Upload a DRM-free EPUB.');
  }
}

function parseNavToc(html, navPath) {
  const doc = parseDocument(html, { recognizeSelfClosing: true });
  const navs = findAll(doc, 'nav');
  const nav = navs.find((n) => /\btoc\b/.test(String(attr(n, 'type') || ''))) || navs[0];
  const entries = [];
  const walkList = (list, depth) => {
    for (const li of childElements(list).filter((el) => localName(el.name) === 'li')) {
      const label = childElements(li).find((el) => ['a', 'span'].includes(localName(el.name)));
      const href = label && localName(label.name) === 'a' ? attr(label, 'href') : null;
      const title = textOf(label);
      if (title && href) entries.push({ title, depth, ...resolveHref(navPath, href) });
      const nested = childElements(li).find((el) => ['ol', 'ul'].includes(localName(el.name)));
      if (nested) walkList(nested, title && href ? depth + 1 : depth);
    }
  };
  const list = nav && childElements(nav).find((el) => ['ol', 'ul'].includes(localName(el.name)));
  if (list) walkList(list, 0);
  return entries;
}

function parseNcxToc(xml, ncxPath) {
  const doc = parseDocument(xml, { xmlMode: true });
  const entries = [];
  const walk = (node, depth) => {
    for (const point of childElements(node).filter((el) => localName(el.name) === 'navpoint')) {
      const title = textOf(findOne(findOne(point, 'navlabel'), 'text'));
      const content = childElements(point).find((el) => localName(el.name) === 'content');
      const src = attr(content, 'src');
      if (title && src) entries.push({ title, depth, ...resolveHref(ncxPath, src) });
      walk(point, depth + 1);
    }
  };
  walk(findOne(doc, 'navmap'), 0);
  return entries;
}

async function readToc(archive, pkg) {
  const navItem = [...pkg.manifest.values()].find((item) => item.properties.includes('nav'));
  if (navItem) {
    const html = await archive.readText(navItem.path);
    const entries = html ? parseNavToc(html, navItem.path) : [];
    if (entries.length) return entries;
  }
  const ncxItem = pkg.manifest.get(pkg.tocId)
    || [...pkg.manifest.values()].find((item) => item.mediaType === 'application/x-dtbncx+xml');
  if (ncxItem) {
    const xml = await archive.readText(ncxItem.path);
    if (xml) return parseNcxToc(xml, ncxItem.path);
  }
  return [];
}

async function readCover(archive, pkg, maxBytes) {
  const items = [...pkg.manifest.values()];
  const candidates = [
    items.find((item) => item.properties.includes('cover-image')),
    pkg.coverId ? pkg.manifest.get(pkg.coverId) : null,
    items.find((item) => item.mediaType.startsWith('image/') && /cover/i.test(`${item.id} ${item.path}`)),
  ].filter(Boolean);
  for (const item of candidates) {
    if (!item.mediaType.startsWith('image/')) continue;
    let buffer;
    try {
      buffer = await archive.read(item.path);
    } catch {
      continue;
    }
    const kind = sniffImage(buffer);
    if (kind && buffer.length <= maxBytes) return { buffer, ext: kind.ext, mimeType: kind.mime, type: kind.type };
  }
  return null;
}

/** Walks one XHTML spine document and appends blocks. */
class ContentWalker {
  constructor({ archive, filePath, anchors, useHeadingsForOutline, budget }) {
    this.archive = archive;
    this.filePath = filePath;
    this.anchors = anchors;
    this.useHeadingsForOutline = useHeadingsForOutline;
    this.budget = budget;
    this.blocks = [];
    this.runs = [];
    this.pendingMarkers = [];
    this.listStack = [];
    this.indent = 0;
  }

  appendText(text, style) {
    if (!text) return;
    this.budget.chars += text.length;
    if (this.budget.chars > LIMITS.MAX_TEXT_CHARS) throw new ConversionError('EPUB has too much text to convert');
    const last = this.runs[this.runs.length - 1];
    if (last && last.bold === style.bold && last.italic === style.italic) last.text += text;
    else this.runs.push({ text, bold: style.bold, italic: style.italic });
  }

  takeRuns(preserve = false) {
    const runs = this.runs;
    this.runs = [];
    if (!preserve) {
      for (const run of runs) run.text = run.text.replace(/[ \t\r\n\f]+/g, ' ');
    }
    // Trim the paragraph edges, not inner run boundaries.
    while (runs.length && !runs[0].text.trim()) runs.shift();
    while (runs.length && !runs[runs.length - 1].text.trim()) runs.pop();
    if (!runs.length) return null;
    runs[0].text = runs[0].text.replace(/^\s+/, '');
    runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/\s+$/, '');
    return runs.map((r) => ({ ...r, text: r.text.replace(/ *\n */g, '\n') }));
  }

  pushBlock(block) {
    if (this.pendingMarkers.length) {
      this.blocks.push(...this.pendingMarkers);
      this.pendingMarkers = [];
    }
    this.blocks.push(block);
  }

  flush() {
    const runs = this.takeRuns();
    if (runs) this.pushBlock({ type: 'paragraph', runs, indent: this.indent });
  }

  markAnchor(id) {
    const entries = id && this.anchors.get(id);
    if (!entries) return;
    this.anchors.delete(id);
    for (const entry of entries) this.pendingMarkers.push({ type: 'outline', title: entry.title, depth: entry.depth });
  }

  async image(el) {
    const src = attr(el, 'src') || attr(el, 'href');
    const alt = String(attr(el, 'alt') || '').trim();
    const { file } = resolveHref(this.filePath, src);
    this.flush();
    if (file && this.budget.images < LIMITS.MAX_IMAGES) {
      let data = null;
      try {
        data = await this.archive.read(file);
      } catch (err) {
        // One broken or oversized image is skipped; blowing the archive budget is fatal.
        if (this.archive.used > LIMITS.MAX_TOTAL_BYTES) throw err;
      }
      const kind = sniffImage(data);
      if (kind && (kind.type === 'jpeg' || kind.type === 'png') && data.length <= LIMITS.MAX_IMAGE_BYTES) {
        this.budget.images += 1;
        this.pushBlock({ type: 'image', data });
        return;
      }
    }
    if (alt) this.pushBlock({ type: 'paragraph', runs: [{ text: `[Image: ${alt}]`, italic: true }], indent: this.indent });
  }

  async walk(node, style) {
    if (node.type === 'text') {
      this.appendText(node.data, style);
      return;
    }
    if (!isElement(node)) return;
    const tag = localName(node.name);
    if (SKIP_TAGS.has(tag)) return;
    // Close the previous paragraph first so a TOC anchor lands on this element's page.
    if (BLOCK_TAGS.has(tag) || /^h[1-6]$/.test(tag) || tag === 'pre') this.flush();
    this.markAnchor(attr(node, 'id'));

    if (tag === 'br') { this.appendText('\n', style); return; }
    if (tag === 'img' || tag === 'image') { await this.image(node); return; }
    if (tag === 'hr') { this.flush(); return; }
    if (tag === 'svg') {
      for (const img of findAll(node, 'image')) await this.image(img);
      return;
    }

    const headingMatch = /^h([1-6])$/.exec(tag);
    if (headingMatch) {
      this.flush();
      for (const child of node.children || []) await this.walk(child, { bold: true, italic: style.italic });
      const runs = this.takeRuns();
      if (!runs) return;
      const level = Number(headingMatch[1]);
      if (this.useHeadingsForOutline && level <= 2) {
        const title = runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim().slice(0, 120);
        this.pendingMarkers.push({ type: 'outline', title, depth: level - 1 });
      }
      this.pushBlock({ type: 'heading', level, runs });
      return;
    }

    if (tag === 'pre') {
      this.flush();
      for (const child of node.children || []) await this.walk(child, style);
      const runs = this.takeRuns(true);
      if (runs) this.pushBlock({ type: 'pre', runs, indent: this.indent });
      return;
    }

    const nextStyle = {
      bold: style.bold || BOLD_TAGS.has(tag),
      italic: style.italic || ITALIC_TAGS.has(tag),
    };
    if (!BLOCK_TAGS.has(tag)) {
      if ((tag === 'td' || tag === 'th') && this.runs.some((r) => r.text.trim())) this.appendText('  |  ', style);
      for (const child of node.children || []) await this.walk(child, nextStyle);
      return;
    }

    this.flush();
    const indentBefore = this.indent;
    if (tag === 'blockquote' || tag === 'dd') this.indent += 18;
    if (tag === 'ul' || tag === 'ol') {
      this.listStack.push({ ordered: tag === 'ol', n: 0 });
      this.indent += 14;
    }
    if (tag === 'li') {
      const list = this.listStack[this.listStack.length - 1];
      if (list) list.n += 1;
      this.appendText(list?.ordered ? `${list.n}. ` : '• ', style);
    }
    for (const child of node.children || []) await this.walk(child, nextStyle);
    this.flush();
    if (tag === 'ul' || tag === 'ol') this.listStack.pop();
    this.indent = indentBefore;
  }

  finish() {
    this.flush();
    if (this.pendingMarkers.length) this.blocks.push(...this.pendingMarkers);
    this.pendingMarkers = [];
    return this.blocks;
  }
}

/**
 * @param {Buffer} buffer
 * @param {{ maxCoverBytes?: number }} [opts]
 */
async function parseEpub(buffer, opts = {}) {
  const archive = await openArchive(buffer);
  const pkg = await readPackage(archive);
  if (!pkg.spine.length) throw new ConversionError('Invalid EPUB file. The reading order (spine) is empty.');
  await assertNotEncrypted(archive, pkg);

  const spinePaths = new Set(pkg.spine.map((item) => item.path));
  const toc = (await readToc(archive, pkg)).filter((entry) => spinePaths.has(entry.file));
  const tocByFile = new Map();
  for (const entry of toc) {
    if (!tocByFile.has(entry.file)) tocByFile.set(entry.file, []);
    tocByFile.get(entry.file).push(entry);
  }

  const budget = { chars: 0, images: 0 };
  const blocks = [];
  for (const item of pkg.spine) {
    const html = await archive.readText(item.path);
    if (!html) continue;
    const doc = parseDocument(html, { recognizeSelfClosing: true, decodeEntities: true });
    const fileEntries = tocByFile.get(item.path) || [];
    const anchors = new Map();
    const startMarkers = [];
    for (const entry of fileEntries) {
      if (!entry.fragment) {
        startMarkers.push(entry);
        continue;
      }
      if (!anchors.has(entry.fragment)) anchors.set(entry.fragment, []);
      anchors.get(entry.fragment).push(entry);
    }

    const walker = new ContentWalker({
      archive,
      filePath: item.path,
      anchors,
      useHeadingsForOutline: toc.length === 0,
      budget,
    });
    const body = findOne(doc, 'body') || doc;
    for (const child of body.children || []) await walker.walk(child, { bold: false, italic: false });
    const fileBlocks = walker.finish();

    // Anchors never found in the markup point at the start of their file.
    const unresolved = fileEntries.filter((entry) => entry.fragment && anchors.has(entry.fragment));
    const head = [...startMarkers, ...unresolved].map((entry) => ({ type: 'outline', title: entry.title, depth: entry.depth }));
    const firstContent = fileBlocks.find((b) => b.type !== 'outline');
    if (!firstContent && !head.length) continue;
    if (fileEntries.length || firstContent?.type === 'heading') blocks.push({ type: 'pagebreak' });
    blocks.push(...head, ...fileBlocks);
  }

  if (!blocks.some((b) => b.type !== 'outline' && b.type !== 'pagebreak')) {
    throw new ConversionError('EPUB has no readable text content');
  }

  const cover = await readCover(archive, pkg, opts.maxCoverBytes || 5 * 1024 * 1024);
  return { title: pkg.title, author: pkg.author, language: pkg.language, blocks, cover };
}

module.exports = { parseEpub, sniffImage, LIMITS };
