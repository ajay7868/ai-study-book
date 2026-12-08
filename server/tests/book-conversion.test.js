const fs = require('fs');
const os = require('os');
const path = require('path');

const UPLOAD_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'book-conversion-'));
process.env.UPLOAD_DIR = UPLOAD_ROOT;
process.env.STORAGE_PROVIDER = 'local';
process.env.PDF_RENDER_INDEX_ON_UPLOAD = 'false';

const JSZip = require('jszip');
const request = require('supertest');
const { createCanvas } = require('canvas');
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
const app = require('../src/app');
const {
  connectDB, disconnectDB, clearDB, seedAdmin, seedUser, seedVendor, seedUniversity, seedTeacher, seedCategory,
} = require('./setup');
const Book = require('../src/models/Book');
const { convertBookFile, ConversionError } = require('../src/services/bookConversion');
const { decodeUtf8Text, parseTxt } = require('../src/services/bookConversion/txtSource');
const { parseEpub } = require('../src/services/bookConversion/epubSource');
const { declaredBookFormat } = require('../src/middleware/uploadMiddleware');

jest.setTimeout(60000);

const HINDI = 'यह एक हिंदी अनुच्छेद है। किताब पढ़ना अच्छा है।';

const TXT_BOOK = [
  'The Test Novel',
  '',
  'CHAPTER I',
  '',
  'It was a bright cold day in April, and the clocks were striking thirteen.',
  '',
  'A second paragraph with “curly quotes” and an em dash — like this.',
  '',
  'CHAPTER II',
  '',
  `The second chapter has a Hindi line: ${HINDI}`,
  '',
].join('\n');

const coverPng = () => {
  const canvas = createCanvas(60, 80);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 60, 80);
  return canvas.toBuffer('image/png');
};

const xhtml = (title, body) => `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body>${body}</body></html>`;

const buildEpub = async ({ mimetype = 'application/epub+zip', withCover = true, encryptSpine = false } = {}) => {
  const zip = new JSZip();
  if (mimetype) zip.file('mimetype', mimetype, { compression: 'STORE' });
  zip.file('META-INF/container.xml', `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`);
  if (encryptSpine) {
    zip.file('META-INF/encryption.xml', `<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#"><CipherData><CipherReference URI="OEBPS/ch1.xhtml"/></CipherData></EncryptedData>
</encryption>`);
  }
  zip.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="id">test-epub</dc:identifier>
    <dc:title>EPUB Metadata Title</dc:title>
    <dc:creator>EPUB Author</dc:creator>
    <dc:language>en</dc:language>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
    ${withCover ? '<item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/>' : ''}
  </manifest>
  <spine><itemref idref="ch1"/><itemref idref="ch2"/></spine>
</package>`);
  zip.file('OEBPS/nav.xhtml', xhtml('Contents', `<nav epub:type="toc" xmlns:epub="http://www.idpf.org/2007/ops"><ol>
    <li><a href="ch1.xhtml">Chapter One</a></li>
    <li><a href="ch2.xhtml#start">अध्याय दो</a></li>
  </ol></nav>`));
  zip.file('OEBPS/ch1.xhtml', xhtml('One', '<h1>Chapter One</h1><p>It is a truth <em>universally</em> acknowledged.</p><p>Second <b>bold</b> paragraph.</p>'));
  zip.file('OEBPS/ch2.xhtml', xhtml('Two', `<h1 id="start">अध्याय दो</h1><p>${HINDI}</p><ul><li>First item</li><li>Second item</li></ul>`));
  if (withCover) zip.file('OEBPS/cover.png', coverPng());
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
};

const readPdf = async (pdfPath) => {
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(fs.readFileSync(pdfPath)), verbosity: 0 }).promise;
  const outline = (await doc.getOutline()) || [];
  let text = '';
  for (let p = 1; p <= doc.numPages; p += 1) {
    const content = await (await doc.getPage(p)).getTextContent();
    text += `${content.items.map((i) => i.str).join(' ')}\n`;
  }
  const result = { numPages: doc.numPages, outline: outline.map((o) => o.title), text };
  await doc.destroy();
  return result;
};

const writeTmp = (name, data) => {
  const file = path.join(UPLOAD_ROOT, `fixture-${Date.now()}-${name}`);
  fs.writeFileSync(file, data);
  return file;
};

const listStored = () => ['books', 'covers'].flatMap((dir) => {
  const full = path.join(UPLOAD_ROOT, dir);
  return fs.existsSync(full) ? fs.readdirSync(full).map((f) => `${dir}/${f}`) : [];
});

afterAll(() => {
  fs.rmSync(UPLOAD_ROOT, { recursive: true, force: true });
});

describe('book conversion (TXT / EPUB → PDF)', () => {
  it('converts TXT with CHAPTER headings into a PDF with an outline', async () => {
    const input = writeTmp('novel.txt', TXT_BOOK);
    const output = `${input}.pdf`;
    const result = await convertBookFile({ format: 'txt', inputPath: input, outputPath: output, title: 'The Test Novel', author: 'A. Writer' });

    expect(result.outlineCount).toBe(2);
    expect(result.missingGlyphs).toBe(0);
    const pdf = await readPdf(output);
    expect(pdf.numPages).toBe(result.pageCount);
    expect(pdf.outline).toEqual(['CHAPTER I', 'CHAPTER II']);
    expect(pdf.text).toContain('bright cold day in April');
    expect(pdf.text).toContain('“curly quotes”');
  });

  it('converts EPUB using the nav TOC as outline and extracts the cover', async () => {
    const input = writeTmp('book.epub', await buildEpub());
    const output = `${input}.pdf`;
    const result = await convertBookFile({
      format: 'epub', inputPath: input, outputPath: output, coverOutputBase: `${input}-cover`,
    });

    expect(result.metadata).toEqual({ title: 'EPUB Metadata Title', author: 'EPUB Author', language: 'en' });
    expect(result.missingGlyphs).toBe(0);
    expect(result.coverMimeType).toBe('image/png');
    expect(fs.readFileSync(result.coverPath).subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));

    const pdf = await readPdf(output);
    expect(pdf.outline).toEqual(['Chapter One', 'अध्याय दो']);
    expect(pdf.text).toContain('universally');
    expect(pdf.text).toContain('First item');
    expect(pdf.numPages).toBeGreaterThanOrEqual(3); // cover page + one page per chapter
  });

  it('rejects malformed input with a 400 ConversionError', async () => {
    expect(() => decodeUtf8Text(Buffer.from('Caf\xe9', 'latin1'))).toThrow(/UTF-8/);
    expect(() => decodeUtf8Text(Buffer.from([0x41, 0x00, 0x42]))).toThrow(/binary/);
    expect(() => parseTxt(Buffer.from('   \n\n'))).toThrow(ConversionError);

    await expect(parseEpub(await buildEpub({ mimetype: null }))).rejects.toThrow(/mimetype/);
    await expect(parseEpub(await buildEpub({ mimetype: 'application/zip' }))).rejects.toThrow(/mimetype/);
    await expect(parseEpub(await buildEpub({ encryptSpine: true }))).rejects.toThrow(/DRM/);
    await expect(parseEpub(Buffer.from('PK\x03\x04 truncated'))).rejects.toMatchObject({ statusCode: 400 });
  });

  it('detects the declared format from extension first, then MIME type', () => {
    expect(declaredBookFormat({ originalname: 'a.epub', mimetype: 'application/octet-stream' })).toBe('epub');
    expect(declaredBookFormat({ originalname: 'a.txt', mimetype: 'text/plain' })).toBe('txt');
    expect(declaredBookFormat({ originalname: 'a.pdf', mimetype: 'application/pdf' })).toBe('pdf');
    expect(declaredBookFormat({ originalname: 'a.pdf', mimetype: 'application/epub+zip' })).toBeNull();
    expect(declaredBookFormat({ originalname: 'a.exe', mimetype: 'application/x-msdownload' })).toBeNull();
  });
});

describe('EPUB / TXT uploads on every upload endpoint', () => {
  let category;

  beforeAll(connectDB);
  afterAll(disconnectDB);
  beforeEach(async () => {
    await clearDB();
    category = await seedCategory('Conversion');
  });

  const upload = (endpoint, token, file, contentType, fields = {}) => {
    const req = request(app).post(endpoint).set('Authorization', `Bearer ${token}`);
    for (const [k, v] of Object.entries({ category: category._id.toString(), ...fields })) req.field(k, v);
    return req.attach('pdfFile', file, { contentType });
  };

  const expectStoredPdf = async (res, format) => {
    expect(res.statusCode).toBe(201);
    const book = await Book.findById(res.body.data.book._id);
    expect(book.sourceFormat).toBe(format);
    expect(book.pdfFile).toMatch(/\.pdf$/);
    expect(fs.readFileSync(book.pdfFile).subarray(0, 4).toString()).toBe('%PDF');
    expect(book.totalPages).toBeGreaterThan(1);
    return book;
  };

  it('admin EPUB upload converts, fills metadata, extracts cover and exposes outline chapters', async () => {
    const { token } = await seedAdmin();
    const epub = writeTmp('admin.epub', await buildEpub());
    const res = await upload('/api/books', token, epub, 'application/epub+zip', { title: 'Admin EPUB', author: 'Admin Author' });
    const book = await expectStoredPdf(res, 'epub');
    expect(book.title).toBe('Admin EPUB');
    expect(book.coverImage).toMatch(/^covers\/[\w-]+\.png$/);
    expect(fs.existsSync(path.join(UPLOAD_ROOT, book.coverImage))).toBe(true);

    const cover = await request(app).get(`/uploads/${book.coverImage}`);
    expect(cover.statusCode).toBe(200);
    expect(cover.headers['content-type']).toMatch(/image\/png/);

    const { token: userToken } = await seedUser('+919555500001');
    const chapters = await request(app).get(`/api/reader/${book._id}/chapters`).set('Authorization', `Bearer ${userToken}`);
    expect(chapters.statusCode).toBe(200);
    expect(chapters.body.data.chapters.map((c) => c.title)).toEqual(['Chapter One', 'अध्याय दो']);
  });

  it('admin TXT upload converts and stores only the PDF', async () => {
    const { token } = await seedAdmin();
    const before = listStored();
    const txt = writeTmp('admin.txt', TXT_BOOK);
    const book = await expectStoredPdf(
      await upload('/api/books', token, txt, 'text/plain', { title: 'Admin TXT', author: 'Someone' }),
      'txt'
    );
    const added = listStored().filter((f) => !before.includes(f));
    expect(added).toEqual([`books/${path.basename(book.pdfFile)}`]);
  });

  it('vendor, university and teacher uploads accept TXT and EPUB', async () => {
    const { token: vendorToken } = await seedVendor();
    await expectStoredPdf(
      await upload('/api/vendor/books', vendorToken, writeTmp('vendor.txt', TXT_BOOK), 'text/plain', { title: 'Vendor TXT', isFree: 'true' }),
      'txt'
    );

    const { vendor: university, token: universityToken } = await seedUniversity();
    await expectStoredPdf(
      await upload('/api/university/books', universityToken, writeTmp('uni.epub', await buildEpub()), 'application/epub+zip', { title: 'Uni EPUB' }),
      'epub'
    );

    const { token: teacherToken } = await seedTeacher(university._id);
    await expectStoredPdf(
      await upload('/api/teacher/books', teacherToken, writeTmp('teacher.epub', await buildEpub({ withCover: false })), 'application/epub+zip', { title: 'Teacher EPUB' }),
      'epub'
    );
  });

  it('returns 400 for malformed EPUB/TXT and leaves no files behind', async () => {
    const { token } = await seedAdmin();
    const before = listStored();
    const cases = [
      ['not-zip.epub', Buffer.from('just text, not a zip'), 'application/epub+zip', /not an EPUB/i],
      ['no-mimetype.epub', await buildEpub({ mimetype: null }), 'application/epub+zip', /mimetype/i],
      ['drm.epub', await buildEpub({ encryptSpine: true }), 'application/epub+zip', /DRM/i],
      ['binary.txt', Buffer.from([0x48, 0x00, 0x01, 0x02, 0xff, 0x00]), 'text/plain', /UTF-8|binary/i],
      ['latin1.txt', Buffer.from('Caf\xe9 cr\xe8me na\xefve fa\xe7ade.\n', 'latin1'), 'text/plain', /UTF-8/i],
    ];
    for (const [name, data, type, message] of cases) {
      const res = await upload('/api/books', token, writeTmp(name, data), type, { title: name, author: 'X' });
      expect({ name, status: res.statusCode }).toEqual({ name, status: 400 });
      expect(res.body.message).toMatch(message);
    }
    expect(listStored()).toEqual(before);
    expect(await Book.countDocuments()).toBe(0);
  });
});
