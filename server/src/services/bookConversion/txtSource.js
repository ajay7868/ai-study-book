/**
 * Plain-text book → layout blocks. Chapter headings become outline entries.
 * Heuristics originate from scripts/downloadTestBooks.js (Gutenberg TXT → PDF).
 */
const ConversionError = require('./conversionError');

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000E-\u001F\u007F]/g;

function decodeUtf8Text(buffer) {
  if (!buffer || !buffer.length) throw new ConversionError('TXT file is empty');
  if (buffer.includes(0)) throw new ConversionError('Invalid TXT file. It looks binary (contains NUL bytes).');
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw new ConversionError('Invalid TXT file. Text must be UTF-8 encoded.');
  }
  const controls = (text.match(CONTROL_CHARS) || []).length;
  if (controls > Math.max(8, text.length * 0.001)) {
    throw new ConversionError('Invalid TXT file. It contains binary control characters.');
  }
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(CONTROL_CHARS, '');
  if (!text.trim()) throw new ConversionError('TXT file has no readable text');
  return text;
}

const stripGutenbergBoilerplate = (rawText) => {
  const startMatch = rawText.match(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n/i);
  let body = rawText;
  if (startMatch) body = body.slice(startMatch.index + startMatch[0].length);
  const end = body.search(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK/i);
  if (end >= 0) body = body.slice(0, end);
  return body.trim();
};

const NUMBER_WORD = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last)';
const NUMBER = `(?:[IVXLCDM]+|\\d+|${NUMBER_WORD}(?:[- ]${NUMBER_WORD})?)`;
const PART_HEADING = new RegExp(`^(?:BOOK|PART|VOLUME|ACT)\\s+${NUMBER}\\b`, 'i');
const CHAPTER_HEADING = new RegExp(`^(?:CHAPTER|CHAPITRE|LETTER|STAVE|SECTION|CANTO|SCENE)\\s+${NUMBER}\\b`, 'i');
const NAMED_HEADING = /^(?:PROLOGUE|EPILOGUE|PREFACE|INTRODUCTION|FOREWORD|AFTERWORD|APPENDIX|CONCLUSION)\b/i;
const HINDI_HEADING = /^(?:अध्याय|भाग|पाठ|प्रकरण|खंड|खण्ड)\s*[-–:.]?\s*(?:[\d०-९]+|[IVXLCDM]+)/;

/** @returns {null | 'part' | 'chapter'} */
function headingKind(text) {
  if (!text || text.length > 80) return null;
  if (HINDI_HEADING.test(text)) return 'chapter';
  // Real headings start with a capital ("Chapter 1", "CHAPTER I"), not mid-sentence words.
  if (!/^[A-Z]/.test(text)) return null;
  if (text.split(/\s+/).length > 12) return null;
  if (PART_HEADING.test(text)) return 'part';
  if (CHAPTER_HEADING.test(text)) return 'chapter';
  if (NAMED_HEADING.test(text) && text.length <= 40) return 'chapter';
  return null;
}

function splitParagraphs(body) {
  const lines = body.split('\n');
  const blank = lines.filter((l) => !l.trim()).length;
  // Files with one paragraph per line and almost no blank lines.
  if (lines.length > 20 && blank < lines.length * 0.05) {
    return lines.map((l) => l.trim()).filter(Boolean).map((l) => ({ text: l, preserveLines: false }));
  }
  return body
    .split(/\n[ \t]*\n|\f/)
    .map((chunk) => {
      const chunkLines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!chunkLines.length) return null;
      // Short lines stacked together are verse, addresses or headings: keep the breaks.
      const verse = chunkLines.length > 1 && chunkLines.every((l) => l.length < 50);
      return { text: verse ? chunkLines.join('\n') : chunkLines.join(' '), preserveLines: verse };
    })
    .filter(Boolean);
}

/**
 * @returns {{ title: string, author: string, language: string, blocks: object[] }}
 */
function parseTxt(buffer) {
  const text = decodeUtf8Text(buffer);
  const paragraphs = splitParagraphs(stripGutenbergBoilerplate(text) || text);

  const kinds = paragraphs.map((p) => headingKind(p.text.replace(/\s+/g, ' ').trim()));
  // Three or more headings in a row is a table of contents, not chapters.
  for (let i = 0; i < kinds.length;) {
    if (!kinds[i]) { i += 1; continue; }
    let j = i;
    while (j < kinds.length && kinds[j]) j += 1;
    if (j - i >= 3) for (let k = i; k < j; k += 1) kinds[k] = null;
    i = j;
  }

  const blocks = [];
  let sawPart = false;
  paragraphs.forEach((p, idx) => {
    const kind = kinds[idx];
    if (!kind) {
      blocks.push({ type: 'paragraph', runs: [{ text: p.text }], preserveLines: p.preserveLines });
      return;
    }
    if (kind === 'part') sawPart = true;
    const title = p.text.replace(/\s+/g, ' ').trim();
    blocks.push({ type: 'outline', title: title.slice(0, 120), depth: kind === 'chapter' && sawPart ? 1 : 0 });
    blocks.push({
      type: 'heading',
      level: kind === 'part' ? 1 : 2,
      runs: [{ text: p.text, bold: true }],
      pageBreak: true,
    });
  });

  const hasDevanagari = /[\u0900-\u097F]/.test(text.slice(0, 20000));
  return { title: '', author: '', language: hasDevanagari ? 'hi' : '', blocks };
}

module.exports = { parseTxt, decodeUtf8Text, stripGutenbergBoilerplate, headingKind };
