/**
 * Layout blocks → PDF with pdfkit. Outline markers become PDF bookmarks, which
 * the reader already turns into chapters (bookTextIndexService.outlineChapters).
 *
 * Fonts: bundled Noto Sans (Latin, Greek, Cyrillic, Devanagari) and Noto Sans
 * Devanagari for Hindi/Marathi/Sanskrit shaping, plus optional BOOK_FONT_PATHS.
 * Each character uses the first font that has a glyph for it.
 */
const fs = require('fs');
const PDFDocument = require('pdfkit');
const fontkit = require('fontkit');
const ConversionError = require('./conversionError');

const PAGE = { size: 'A5', margins: { top: 54, bottom: 54, left: 50, right: 50 } };
const BODY_SIZE = 11;
const HEADING_SIZE = { 1: 19, 2: 16, 3: 13.5 };
const TEXT_COLOR = '#1f1f1f';

const BUNDLED_FAMILIES = [
  {
    name: 'NotoSans',
    files: {
      regular: '@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf',
      bold: '@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf',
      italic: '@expo-google-fonts/noto-sans/400Regular_Italic/NotoSans_400Regular_Italic.ttf',
      boldItalic: '@expo-google-fonts/noto-sans/700Bold_Italic/NotoSans_700Bold_Italic.ttf',
    },
  },
  {
    name: 'NotoDeva',
    script: /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF]/u,
    files: {
      regular: '@expo-google-fonts/noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf',
      bold: '@expo-google-fonts/noto-sans-devanagari/700Bold/NotoSansDevanagari_700Bold.ttf',
    },
  },
];

const WIN_ANSI_EXTRA = new Set([...'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'].map((c) => c.codePointAt(0)));

const resolveModuleFile = (spec) => {
  try {
    return require.resolve(spec);
  } catch {
    return null;
  }
};

class FontFamily {
  constructor({ name, paths, script = null, font = null, standard = false, postscriptName }) {
    this.name = name;
    this.paths = paths;
    this.script = script;
    this.font = font;
    this.standard = standard;
    this.postscriptName = postscriptName;
    this.glyphCache = new Map();
  }

  has(cp) {
    if (this.standard) return (cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff) || cp === 0x0a || WIN_ANSI_EXTRA.has(cp);
    let v = this.glyphCache.get(cp);
    if (v === undefined) {
      v = this.font.hasGlyphForCodePoint(cp);
      this.glyphCache.set(cp, v);
    }
    return v;
  }

  register(doc) {
    if (this.standard) return;
    for (const [style, file] of Object.entries(this.paths)) {
      doc.registerFont(`${this.name}-${style}`, file, this.postscriptName);
    }
  }

  fontName({ bold, italic }) {
    if (this.standard) {
      if (bold && italic) return 'Helvetica-BoldOblique';
      if (bold) return 'Helvetica-Bold';
      if (italic) return 'Helvetica-Oblique';
      return 'Helvetica';
    }
    const order = bold && italic ? ['boldItalic', 'bold', 'italic'] : bold ? ['bold'] : italic ? ['italic'] : [];
    const style = order.find((s) => this.paths[s]) || 'regular';
    return `${this.name}-${style}`;
  }
}

function openFamily(name, paths, script) {
  try {
    let font = fontkit.openSync(paths.regular);
    let postscriptName;
    if (Array.isArray(font.fonts)) {
      font = font.fonts[0];
      postscriptName = font.postscriptName;
    }
    return new FontFamily({ name, paths, script, font, postscriptName });
  } catch {
    return null;
  }
}

let cachedFamilies = null;

/** @param {string[]} extraFontPaths */
function loadFontFamilies(extraFontPaths = []) {
  if (cachedFamilies) return cachedFamilies;
  const families = [];
  for (const def of BUNDLED_FAMILIES) {
    const paths = {};
    for (const [style, spec] of Object.entries(def.files)) {
      const file = resolveModuleFile(spec);
      if (file) paths[style] = file;
    }
    const family = paths.regular ? openFamily(def.name, paths, def.script) : null;
    if (family) families.push(family);
  }
  extraFontPaths.forEach((file, i) => {
    const family = fs.existsSync(file) ? openFamily(`Extra${i}`, { regular: file }, null) : null;
    if (family) families.push(family);
  });
  if (!families.length) {
    families.push(new FontFamily({ name: 'Helvetica', paths: {}, standard: true }));
  }
  cachedFamilies = families;
  return families;
}

const SIMPLE_LATIN = /^[\u0000-\u024F\u2000-\u206F\u20AC]*$/u;

const isNeutral = (cp) => (cp < 0x80 && !((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)))
  || cp === 0xa0
  || (cp >= 0x2000 && cp <= 0x206f)
  || (cp >= 0x0300 && cp <= 0x036f);

class TextShaper {
  constructor(families) {
    this.families = families;
    this.primary = families[0];
    this.choice = new Map();
    this.missingGlyphs = 0;
  }

  familyFor(ch, cp) {
    let fam = this.choice.get(cp);
    if (fam !== undefined) return fam;
    fam = this.families.find((f) => f.script && f.script.test(ch) && f.has(cp))
      || this.families.find((f) => f.has(cp))
      || null;
    this.choice.set(cp, fam);
    return fam;
  }

  /** Split a styled run into [{ text, font }] pieces that each font can draw. */
  segments(run) {
    const style = { bold: !!run.bold, italic: !!run.italic };
    const text = run.text;
    if (!this.primary.standard && SIMPLE_LATIN.test(text)) {
      return [{ text, font: this.primary.fontName(style) }];
    }
    const out = [];
    let current = null;
    let buf = '';
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      let fam;
      if (current && isNeutral(cp) && current.has(cp)) {
        fam = current;
      } else {
        fam = this.familyFor(ch, cp);
        if (!fam) {
          if (cp !== 0x0a) this.missingGlyphs += 1;
          fam = current || this.primary;
        }
      }
      if (fam !== current) {
        if (buf) out.push({ text: buf, font: current.fontName(style) });
        buf = '';
        current = fam;
      }
      buf += fam.standard && !fam.has(cp) ? '?' : ch;
    }
    if (buf) out.push({ text: buf, font: current.fontName(style) });
    return out;
  }
}

class Composer {
  constructor(doc, shaper, maxPages) {
    this.doc = doc;
    this.shaper = shaper;
    this.maxPages = maxPages;
    this.pageCount = 1;
    this.pageHasContent = false;
    this.pendingOutline = [];
    this.outlineStack = [];
    this.outlineCount = 0;
    doc.on('pageAdded', () => {
      this.pageCount += 1;
      this.pageHasContent = false;
      if (this.pageCount > this.maxPages) {
        throw new ConversionError(`Converted book exceeds ${this.maxPages} pages`);
      }
    });
  }

  get left() { return this.doc.page.margins.left; }
  get width() { return this.doc.page.width - this.doc.page.margins.left - this.doc.page.margins.right; }
  get bottom() { return this.doc.page.height - this.doc.page.margins.bottom; }
  remaining() { return this.bottom - this.doc.y; }

  newPage() {
    this.doc.addPage();
  }

  breakIfNeeded(minSpace) {
    if (this.pageHasContent && this.remaining() < minSpace) this.newPage();
  }

  addOutline(title, depth) {
    const parentIdx = Math.min(Math.max(0, depth), this.outlineStack.length) - 1;
    const parent = parentIdx >= 0 ? this.outlineStack[parentIdx] : this.doc.outline;
    const item = parent.addItem(String(title).slice(0, 200));
    this.outlineStack.length = parentIdx + 1;
    this.outlineStack.push(item);
    this.outlineCount += 1;
  }

  flushOutline() {
    for (const marker of this.pendingOutline) this.addOutline(marker.title, marker.depth);
    this.pendingOutline = [];
  }

  writeRuns(runs, { size = BODY_SIZE, color = TEXT_COLOR, align = 'left', indent = 0, lineGap = 3 } = {}) {
    const pieces = [];
    for (const run of runs) {
      if (!run.text) continue;
      for (const seg of this.shaper.segments(run)) {
        const last = pieces[pieces.length - 1];
        if (last && last.font === seg.font) last.text += seg.text;
        else pieces.push(seg);
      }
    }
    if (!pieces.length) return;
    const { doc } = this;
    const x = this.left + indent;
    pieces.forEach((piece, i) => {
      const continued = i < pieces.length - 1;
      doc.font(piece.font).fontSize(size).fillColor(color);
      if (i === 0) {
        doc.text(piece.text, x, doc.y, { width: this.width - indent, align, lineGap, continued });
      } else {
        doc.text(piece.text, { continued });
      }
    });
    doc.x = this.left;
    this.pageHasContent = true;
  }

  image(data, { fullPage = false } = {}) {
    const { doc } = this;
    let img;
    try {
      img = doc.openImage(data);
    } catch {
      return false;
    }
    const maxH = fullPage ? this.bottom - doc.page.margins.top : (this.bottom - doc.page.margins.top) * 0.8;
    const scale = Math.min(fullPage ? Infinity : 1, this.width / img.width, maxH / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    if (this.pageHasContent && this.remaining() < h) this.newPage();
    this.flushOutline();
    const y = fullPage ? doc.page.margins.top + (maxH - h) / 2 : doc.y;
    doc.image(img, this.left + (this.width - w) / 2, y, { width: w, height: h });
    doc.y = y + h;
    doc.x = this.left;
    this.pageHasContent = true;
    doc.moveDown(0.6);
    return true;
  }

  titlePage(meta, cover) {
    const { doc } = this;
    if (cover && (cover.type === 'jpeg' || cover.type === 'png') && this.image(cover.buffer, { fullPage: true })) {
      return;
    }
    doc.y = doc.page.height * 0.3;
    this.writeRuns([{ text: meta.title, bold: true }], { size: 24, align: 'center', color: '#111111', lineGap: 4 });
    if (meta.author) {
      doc.moveDown(0.8);
      this.writeRuns([{ text: `by ${meta.author}` }], { size: 14, align: 'center', color: '#555555' });
    }
  }

  block(block) {
    const { doc } = this;
    switch (block.type) {
      case 'outline':
        this.pendingOutline.push(block);
        return;
      case 'pagebreak':
        if (this.pageHasContent) this.newPage();
        return;
      case 'heading': {
        const size = HEADING_SIZE[block.level] || 12;
        if (block.pageBreak && this.pageHasContent) this.newPage();
        else this.breakIfNeeded(size * 5);
        if (this.pageHasContent) doc.moveDown(0.7);
        this.flushOutline();
        this.writeRuns(block.runs.map((r) => ({ ...r, bold: true })), { size, color: '#111111', lineGap: 2 });
        doc.moveDown(0.6);
        return;
      }
      case 'pre':
        this.breakIfNeeded(BODY_SIZE * 2);
        this.flushOutline();
        this.writeRuns(block.runs, { size: 9.5, indent: block.indent || 0, lineGap: 1.5 });
        doc.moveDown(0.5);
        return;
      case 'image':
        this.image(block.data);
        return;
      case 'paragraph':
      default:
        this.breakIfNeeded(BODY_SIZE * 2.5);
        this.flushOutline();
        this.writeRuns(block.runs, { indent: block.indent || 0, lineGap: block.preserveLines ? 2 : 3 });
        doc.moveDown(0.45);
    }
  }
}

/**
 * @param {{ blocks: object[], meta: { title: string, author?: string, language?: string },
 *   cover?: { buffer: Buffer, type: string } | null, outputPath: string, maxPages?: number, fontPaths?: string[] }} opts
 * @returns {Promise<{ pageCount: number, outlineCount: number, missingGlyphs: number }>}
 */
async function composePdf({ blocks, meta, cover = null, outputPath, maxPages = 5000, fontPaths = [] }) {
  const families = loadFontFamilies(fontPaths);
  const doc = new PDFDocument({
    size: PAGE.size,
    margins: PAGE.margins,
    lang: meta.language || undefined,
    displayTitle: true,
    info: { Title: meta.title, Author: meta.author || '', Creator: 'StudyPathShala book converter' },
  });
  families.forEach((f) => f.register(doc));

  const out = fs.createWriteStream(outputPath);
  const done = new Promise((resolve, reject) => {
    out.on('finish', resolve);
    out.on('error', reject);
  });
  doc.pipe(out);

  const shaper = new TextShaper(families);
  const composer = new Composer(doc, shaper, maxPages);
  try {
    if (!blocks.some((b) => b.type === 'outline')) composer.addOutline('Title Page', 0);
    composer.titlePage(meta, cover);
    composer.newPage();
    for (const block of blocks) composer.block(block);
    composer.flushOutline();
  } catch (err) {
    out.destroy();
    throw err;
  }
  doc.end();
  await done;
  return { pageCount: composer.pageCount, outlineCount: composer.outlineCount, missingGlyphs: shaper.missingGlyphs };
}

module.exports = { composePdf, loadFontFamilies };
