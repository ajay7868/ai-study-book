const { connectDB, disconnectDB, clearDB, seedCategory } = require('./setup');
const Book = require('../src/models/Book');
const BookPageText = require('../src/models/BookPageText');
const { searchBookPages } = require('../src/services/bookTextIndexService');
const { ensureTextIndex, ensureTextIndexes } = require('../src/services/textIndexService');

jest.setTimeout(30000);

let category;

beforeAll(async () => {
  await connectDB();
});

afterAll(async () => {
  await disconnectDB();
});

beforeEach(async () => {
  await clearDB();
  category = await seedCategory('Languages');
});

const hindiBook = () => Book.create({
  title: 'भौतिक विज्ञान',
  author: 'पाठशाला',
  category: category._id,
  pdfFile: '/tmp/hindi.pdf',
  totalPages: 3,
  isFree: true,
  isPublished: true,
  language: 'hi',
});

const textIndexOf = async (Model) => (await Model.collection.indexes()).find((ix) => ix.key._fts === 'text');

describe('text indexes accept languages MongoDB cannot stem', () => {
  it('stores and searches a Hindi-tagged page', async () => {
    const book = await hindiBook();
    await BookPageText.insertMany([
      { book: book._id, pageNumber: 1, language: 'hi', text: 'प्रकाश का अपवर्तन और परावर्तन' },
      { book: book._id, pageNumber: 2, language: 'mr', text: 'विद्युत प्रवाह' },
      { book: book._id, pageNumber: 3, language: 'en', text: 'Refraction of light' },
    ]);

    const hits = await searchBookPages(book, 'अपवर्तन', 3);
    expect(hits.map((h) => h.pageNumber)).toEqual([1]);
    expect(hits[0].snippet).toContain('अपवर्तन');

    const direct = await BookPageText.find({ book: book._id, $text: { $search: 'Refraction' } }).lean();
    expect(direct.map((row) => row.pageNumber)).toEqual([3]);
  });

  it('saves and finds a Hindi book in the catalogue index', async () => {
    await hindiBook();
    const found = await Book.find({ $text: { $search: 'विज्ञान' } }).lean();
    expect(found).toHaveLength(1);
  });

  it('rebuilds an old text index whose options differ, then stays a no-op', async () => {
    const coll = BookPageText.collection;
    const current = await textIndexOf(BookPageText);
    await coll.dropIndex(current.name);
    await coll.createIndex({ text: 'text' }, { name: current.name });

    const book = await hindiBook();
    await expect(coll.insertOne({ book: book._id, bookVersion: 1, pageNumber: 9, language: 'hi', text: 'पुराना' }))
      .rejects.toThrow(/language override unsupported/i);

    expect(await ensureTextIndex(BookPageText, { apply: false })).toBe('needs-rebuild');
    expect(await ensureTextIndex(BookPageText)).toBe('rebuilt');
    const rebuilt = await textIndexOf(BookPageText);
    expect(rebuilt).toMatchObject({ default_language: 'none', language_override: 'textIndexLanguage' });

    await coll.insertOne({ book: book._id, bookVersion: 1, pageNumber: 9, language: 'hi', text: 'पुराना' });
    expect(await ensureTextIndexes()).toEqual({ Book: 'ok', BookPageText: 'ok' });
  });
});
