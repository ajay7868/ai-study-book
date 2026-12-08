/**
 * End-to-end real-book verification harness.
 *
 * Starts:
 *  - Isolated MongoMemoryServer (never touches dev/prod MongoDB)
 *  - Actual Express server (server.js) with isolated UPLOAD_DIR and placeholder keys
 *  - Actual Vite client dev server proxying /api -> Express server
 *
 * Exercises:
 *  - Rejection of malformed uploads (spoofed .pdf, broken .epub, binary / non-UTF-8 .txt) with 0 orphan files
 *  - EPUB and TXT uploads converted to PDF server-side (outline chapters, extracted EPUB cover)
 *  - Real HTTP multipart upload of Project Gutenberg PDFs, native PDFs, and Moby-Dick stress PDF
 *  - Vendor upload + approval + paid preview lock + placeholder Razorpay 503
 *  - Vendor bankDetails AES-256-GCM encryption on PUT /api/vendor/me
 *  - Background BookPageText indexing & PDF outline chapter extraction
 *  - Catalog listing/search, reader page rendering (cold vs cached, mid/last page), text layer, in-book search
 *  - Progress, bookmarks, notes, highlights, doubts (including regex characters)
 *  - AI endpoints with placeholder key (graceful 503, 0 quota burned) + mocked Gemini verification
 *  - Live Vite frontend & /api proxy verification
 *
 * Usage:
 *   node src/scripts/verifyRealBooks.js
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const net = require('net');
const assert = require('assert');
const { performance } = require('perf_hooks');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { main: ensureFixtures, FIXTURES_DIR } = require('./downloadTestBooks');

const SERVER_ROOT = path.resolve(__dirname, '../..');
const CLIENT_ROOT = path.resolve(SERVER_ROOT, '../client');
const ISOLATED_UPLOADS = path.join(FIXTURES_DIR, 'uploads-test');

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const waitForHttp = async (url, timeoutMs = 45000) => {
  const deadline = Date.now() + timeoutMs;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return;
      lastErr = new Error(`HTTP ${res.status} at ${url}`);
    } catch (err) {
      lastErr = err;
    }
    await sleep(350);
  }
  throw new Error(`Timed out waiting for ${url}: ${lastErr?.message}`);
};

const apiJson = async (baseUrl, route, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  let body = opts.body;
  if (body && !(body instanceof FormData) && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${route}`, {
    method: opts.method || 'GET',
    headers,
    body,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, json };
};

const apiBinary = async (baseUrl, route, token) => {
  const start = performance.now();
  const res = await fetch(`${baseUrl}${route}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const buf = Buffer.from(await res.arrayBuffer());
  const ms = performance.now() - start;
  return {
    status: res.status,
    contentType: res.headers.get('content-type') || '',
    bytes: buf.length,
    ms,
    buf,
  };
};

const uploadBookMultipart = async (baseUrl, endpoint, token, fields, filePaths = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null) form.append(k, String(v));
  }
  if (filePaths.pdfFile) {
    const buf = fs.readFileSync(filePaths.pdfFile);
    const filename = filePaths.pdfFilename || path.basename(filePaths.pdfFile);
    const mime = filePaths.pdfMime || 'application/pdf';
    form.append('pdfFile', new Blob([buf], { type: mime }), filename);
  }
  if (filePaths.coverImage) {
    const buf = fs.readFileSync(filePaths.coverImage);
    form.append('coverImage', new Blob([buf], { type: 'image/png' }), path.basename(filePaths.coverImage));
  }
  return apiJson(baseUrl, endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
};

const runMockedAiSanityCheck = async () => {
  const Module = require('module');
  const origLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === '@google/generative-ai') {
      return {
        GoogleGenerativeAI: class MockGoogleAI {
          getGenerativeModel() {
            return {
              async generateContent(prompt) {
                return {
                  response: {
                    text: () => `MOCKED_GEMINI_RESPONSE (promptLen=${prompt.length})`,
                  },
                };
              },
            };
          }
        },
      };
    }
    return origLoad.apply(this, arguments);
  };

  const prevKey = process.env.GEMINI_API_KEY;
  try {
    process.env.GEMINI_API_KEY = 'mocked-valid-key-for-test';
    delete require.cache[require.resolve('../services/aiService')];
    const aiService = require('../services/aiService');
    const answer = await aiService.askAboutBook('Pride and Prejudice', 'Jane Austen', 'It is a truth universally acknowledged...', 'What is the opening theme?');
    const summary = await aiService.summarizePage('Pride and Prejudice', 'It is a truth universally acknowledged...', 1);
    assert(answer.startsWith('MOCKED_GEMINI_RESPONSE'), 'Mocked askAboutBook should return generated text');
    assert(summary.startsWith('MOCKED_GEMINI_RESPONSE'), 'Mocked summarizePage should return generated text');
    return { ok: true, answerSample: answer, summarySample: summary };
  } finally {
    Module._load = origLoad;
    delete require.cache[require.resolve('../services/aiService')];
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
};

async function run() {
  await ensureFixtures();
  const manifest = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'manifest.json'), 'utf-8'));

  if (fs.existsSync(ISOLATED_UPLOADS)) {
    fs.rmSync(ISOLATED_UPLOADS, { recursive: true, force: true });
  }
  fs.mkdirSync(ISOLATED_UPLOADS, { recursive: true });

  const serverPort = await getFreePort();
  const clientPort = await getFreePort();
  const serverBase = `http://127.0.0.1:${serverPort}`;
  const clientBase = `http://127.0.0.1:${clientPort}`;

  let mongod;
  let serverProc;
  let clientProc;
  const serverLogs = [];

  try {
    console.log('\n[1/7] Starting isolated MongoMemoryServer...');
    mongod = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
    const mongoUri = mongod.getUri();

    await mongoose.connect(mongoUri);
    const Admin = require('../models/Admin');
    const Category = require('../models/Category');
    const BookPageText = require('../models/BookPageText');
    const Vendor = require('../models/Vendor');

    const adminEmail = 'realtest-admin@studypathshala.local';
    const adminPass = 'RealTestAdmin#2026';
    await Admin.create({ email: adminEmail, password: adminPass, name: 'Real Test Admin', role: 'admin' });
    const catLiterature = await Category.create({ name: 'Classic Literature', slug: 'classic-literature' });
    const catTech = await Category.create({ name: 'Computer Science & Specs', slug: 'computer-science-specs' });

    console.log(`[2/7] Starting Express API server on ${serverBase} (with placeholder API keys)...`);
    serverProc = spawn('node', ['server.js'], {
      cwd: SERVER_ROOT,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        PORT: String(serverPort),
        MONGODB_URI: mongoUri,
        JWT_SECRET: 'real_book_e2e_jwt_secret_key_for_local_verification_only',
        ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        UPLOAD_DIR: ISOLATED_UPLOADS,
        STORAGE_PROVIDER: 'local',
        GEMINI_API_KEY: 'your_gemini_api_key_placeholder',
        RAZORPAY_KEY_ID: 'rzp_test_your_placeholder',
        RAZORPAY_KEY_SECRET: 'your_razorpay_secret_placeholder',
        TWILIO_ACCOUNT_SID: '',
        TWILIO_AUTH_TOKEN: '',
        TWILIO_PHONE_NUMBER: '',
        SMTP_HOST: '',
        FIREBASE_SERVICE_ACCOUNT: '',
        DISABLE_AI_QUOTA: 'false',
        PDF_RENDER_INDEX_ON_UPLOAD: 'true',
        CLIENT_URL: clientBase,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    serverProc.stdout.on('data', (d) => serverLogs.push(d.toString()));
    serverProc.stderr.on('data', (d) => serverLogs.push(d.toString()));

    await waitForHttp(`${serverBase}/api/health`);

    console.log(`[3/7] Starting Vite client dev server on ${clientBase} (proxying /api -> ${serverBase})...`);
    clientProc = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(clientPort), '--strictPort'], {
      cwd: CLIENT_ROOT,
      env: {
        ...process.env,
        VITE_API_URL: '/api',
        VITE_API_PROXY_TARGET: serverBase,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await waitForHttp(`${clientBase}/`);

    // Verify client + proxy work
    const spaRes = await fetch(`${clientBase}/`);
    const spaHtml = await spaRes.text();
    assert.strictEqual(spaRes.status, 200, 'Client root HTML should return 200');
    assert(spaHtml.includes('<div id="root">'), 'Client HTML should render React root mount');
    const proxyHealth = await apiJson(clientBase, '/api/health');
    assert.strictEqual(proxyHealth.status, 200, 'Client /api proxy -> server /api/health should return 200');

    // Login Admin & Student via real API endpoints
    const adminLogin = await apiJson(serverBase, '/api/auth/admin/login', {
      method: 'POST',
      body: { email: adminEmail, password: adminPass },
    });
    assert.strictEqual(adminLogin.status, 200, 'Admin login should succeed');
    const adminToken = adminLogin.json.data.token;

    const studentPhone = '+919876501234';
    const otpSend = await apiJson(serverBase, '/api/auth/send-otp', {
      method: 'POST',
      body: { phone: studentPhone },
    });
    assert.strictEqual(otpSend.status, 200, 'Dev OTP send should succeed');
    const otpVerify = await apiJson(serverBase, '/api/auth/verify-otp', {
      method: 'POST',
      body: { phone: studentPhone, otp: '123456' },
    });
    assert.strictEqual(otpVerify.status, 200, 'Dev OTP verify should succeed');
    const studentToken = otpVerify.json.data.token;

    console.log('[4/7] Testing malformed upload rejections (spoofed .pdf, broken .epub, bad .txt)...');
    const JSZip = require('jszip');
    const noMimetypeZip = new JSZip();
    noMimetypeZip.file('META-INF/container.xml', '<container/>');
    const malformedFixtures = [
      { name: 'spoofed.pdf', mime: 'application/pdf', data: Buffer.from('NOT_A_REAL_PDF_CONTENT_JUST_PLAIN_TEXT'), withCover: true },
      { name: 'not-a-zip.epub', mime: 'application/epub+zip', data: Buffer.from('plain text pretending to be an EPUB') },
      { name: 'no-mimetype.epub', mime: 'application/epub+zip', data: await noMimetypeZip.generateAsync({ type: 'nodebuffer' }) },
      { name: 'binary.txt', mime: 'text/plain', data: Buffer.from([0x48, 0x69, 0x00, 0x01, 0x02, 0xff, 0x00, 0x7f]) },
      { name: 'latin1.txt', mime: 'text/plain', data: Buffer.from('Caf\xe9 cr\xe8me \xe0 la carte, na\xefve fa\xe7ade.\n', 'latin1') },
    ];
    for (const bad of malformedFixtures) {
      const badPath = path.join(FIXTURES_DIR, bad.name);
      fs.writeFileSync(badPath, bad.data);
      const res = await uploadBookMultipart(
        serverBase,
        '/api/books',
        adminToken,
        { title: `Malformed ${bad.name}`, author: 'Nobody', category: catLiterature._id.toString(), isFree: 'true' },
        { pdfFile: badPath, pdfMime: bad.mime, coverImage: bad.withCover ? manifest.coverPath : undefined }
      );
      fs.unlinkSync(badPath);
      assert.strictEqual(res.status, 400, `${bad.name} should be rejected with 400 (got ${res.status}: ${JSON.stringify(res.json)})`);
    }
    const booksDirFilesBefore = fs.existsSync(path.join(ISOLATED_UPLOADS, 'books'))
      ? fs.readdirSync(path.join(ISOLATED_UPLOADS, 'books'))
      : [];
    const coversDirFilesBefore = fs.existsSync(path.join(ISOLATED_UPLOADS, 'covers'))
      ? fs.readdirSync(path.join(ISOLATED_UPLOADS, 'covers'))
      : [];
    assert.strictEqual(booksDirFilesBefore.length, 0, 'Rejected uploads must leave 0 orphan PDF files on disk');
    assert.strictEqual(coversDirFilesBefore.length, 0, 'Rejected uploads must leave 0 orphan cover files on disk');

    console.log('[5/7] Uploading real public-domain PDFs & running background text indexing...');
    const searchTerms = {
      'pride-and-prejudice': 'Darcy',
      'alice-in-wonderland': 'Rabbit',
      frankenstein: 'Victor',
      'moby-dick': 'Ishmael',
      'attention-is-all-you-need': 'Attention',
      'rfc9110-http-semantics': 'idempotent',
    };

    const uploadedBooks = [];
    for (const fixture of manifest.pdfs) {
      const catId = fixture.sourceType === 'native-pdf' ? catTech._id : catLiterature._id;
      const t0 = performance.now();
      const res = await uploadBookMultipart(
        serverBase,
        '/api/books',
        adminToken,
        {
          title: fixture.title,
          author: fixture.author,
          description: `Real-book test fixture (${fixture.sourceType})`,
          category: catId.toString(),
          isFree: 'true',
          previewPages: '5',
        },
        {
          pdfFile: fixture.path,
          coverImage: fixture.id === 'pride-and-prejudice' ? manifest.coverPath : undefined,
        }
      );
      const uploadMs = performance.now() - t0;
      assert.strictEqual(res.status, 201, `Upload failed for ${fixture.title}: ${JSON.stringify(res.json)}`);
      const book = res.json.data.book;
      assert(book.totalPages > 0, `${fixture.title} must have > 0 pages`);

      // Publish book explicitly (Book defaults to isPublished: true, verify)
      uploadedBooks.push({
        fixture,
        book,
        uploadMs: Math.round(uploadMs),
        searchTerm: searchTerms[fixture.id],
      });
    }

    // EPUB and TXT uploads: converted to PDF on the server, then the same reader pipeline
    const convertedUploads = [
      {
        fixture: { ...manifest.epubs[0], sourceType: 'epub-upload' },
        title: 'Pride and Prejudice (EPUB upload)',
        mime: 'application/epub+zip',
        format: 'epub',
        searchTerm: 'Darcy',
      },
      {
        fixture: { ...manifest.txts.find((t) => t.id === 'alice-in-wonderland'), sourceType: 'txt-upload' },
        title: "Alice's Adventures in Wonderland (TXT upload)",
        mime: 'text/plain',
        format: 'txt',
        searchTerm: 'Rabbit',
      },
    ];
    for (const item of convertedUploads) {
      const t0 = performance.now();
      const res = await uploadBookMultipart(
        serverBase,
        '/api/books',
        adminToken,
        {
          title: item.title,
          author: item.fixture.author,
          description: `Real-book test fixture (${item.fixture.sourceType})`,
          category: catLiterature._id.toString(),
          isFree: 'true',
          previewPages: '5',
        },
        { pdfFile: item.fixture.path, pdfMime: item.mime }
      );
      const uploadMs = performance.now() - t0;
      assert.strictEqual(res.status, 201, `${item.format.toUpperCase()} upload failed: ${JSON.stringify(res.json)}`);
      const book = res.json.data.book;
      assert.strictEqual(book.sourceFormat, item.format, `Expected sourceFormat=${item.format}`);
      assert(book.totalPages > 10, `Converted ${item.format} should have > 10 pages (got ${book.totalPages})`);
      if (item.format === 'epub') assert(book.coverImage, 'EPUB without an uploaded cover should use the extracted EPUB cover');
      uploadedBooks.push({ fixture: item.fixture, book, uploadMs: Math.round(uploadMs), searchTerm: item.searchTerm });
    }
    const storedBookFiles = fs.readdirSync(path.join(ISOLATED_UPLOADS, 'books'));
    assert(storedBookFiles.every((f) => f.endsWith('.pdf')), `Only converted PDFs should be stored (found ${storedBookFiles.join(', ')})`);

    // Wait for background BookPageText indexing across all uploaded books
    const indexStart = performance.now();
    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
      let allIndexed = true;
      for (const item of uploadedBooks) {
        const count = await BookPageText.countDocuments({ book: item.book._id });
        if (count < item.book.totalPages) {
          allIndexed = false;
          break;
        }
      }
      if (allIndexed) break;
      await sleep(250);
    }
    const indexTotalMs = Math.round(performance.now() - indexStart);

    console.log('[6/7] Exercising catalog, reader pagination/chapters/search, annotations, vendor flow & AI...');
    // Catalog listing & search (both direct & via Vite /api proxy)
    const listDirect = await apiJson(serverBase, '/api/books?limit=20');
    assert.strictEqual(listDirect.status, 200);
    assert.strictEqual(listDirect.json.data.books.length, uploadedBooks.length, `All ${uploadedBooks.length} uploaded books should appear in catalog`);

    const listViaViteProxy = await apiJson(clientBase, '/api/books?search=Melville');
    assert.strictEqual(listViaViteProxy.status, 200);
    assert.strictEqual(listViaViteProxy.json.data.books.length, 1, 'Search via Vite proxy should return Moby-Dick');

    const bookMetrics = [];
    for (const item of uploadedBooks) {
      const { book, fixture, uploadMs, searchTerm } = item;
      const slugDetail = await apiJson(serverBase, `/api/books/${book.slug}`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(slugDetail.status, 200, `Book detail by slug failed for ${book.slug}`);

      const info = await apiJson(serverBase, `/api/reader/${book._id}/info`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(info.status, 200);
      assert.strictEqual(info.json.data.totalPages, book.totalPages);

      const chaptersRes = await apiJson(serverBase, `/api/reader/${book._id}/chapters`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(chaptersRes.status, 200);
      const chapters = chaptersRes.json.data.chapters || [];
      assert(chapters.length > 0, `Expected outline chapters for ${book.title}, got 0`);

      // Render page 1 cold + warm, plus mid page and last page
      const coldP1 = await apiBinary(serverBase, `/api/reader/${book._id}/page/1?fmt=webp&dpr=1`, studentToken);
      assert.strictEqual(coldP1.status, 200, `Cold page 1 render failed for ${book.title}`);
      assert(coldP1.contentType.startsWith('image/'), `Expected image content-type, got ${coldP1.contentType}`);
      assert(coldP1.bytes > 1000, `Rendered page 1 too small (${coldP1.bytes} bytes)`);

      const warmP1 = await apiBinary(serverBase, `/api/reader/${book._id}/page/1?fmt=webp&dpr=1`, studentToken);
      assert.strictEqual(warmP1.status, 200);

      const midPage = Math.max(1, Math.floor(book.totalPages / 2));
      const midRender = await apiBinary(serverBase, `/api/reader/${book._id}/page/${midPage}?fmt=png&dpr=1`, studentToken);
      assert.strictEqual(midRender.status, 200, `Mid page ${midPage} render failed for ${book.title}`);

      const lastRender = await apiBinary(serverBase, `/api/reader/${book._id}/page/${book.totalPages}?fmt=webp&dpr=1`, studentToken);
      assert.strictEqual(lastRender.status, 200, `Last page ${book.totalPages} render failed for ${book.title}`);

      // Converted EPUBs with a cover start with an image-only page, so probe the first few
      // pages for the first one that carries text.
      let textPage = 0;
      for (let pn = 1; pn <= Math.min(5, book.totalPages) && !textPage; pn += 1) {
        const textRes = await apiJson(serverBase, `/api/reader/${book._id}/page/${pn}/text`, {
          headers: { Authorization: `Bearer ${studentToken}` },
        });
        assert.strictEqual(textRes.status, 200);
        if (textRes.json.data.text.length > 10) textPage = pn;
      }
      assert(textPage > 0, `No extracted text in the first pages of ${book.title}`);

      const layerRes = await apiJson(serverBase, `/api/reader/${book._id}/page/${textPage}/text-layer`, {
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      assert.strictEqual(layerRes.status, 200);
      assert(Array.isArray(layerRes.json.data.items) && layerRes.json.data.items.length > 0, `Text layer empty for ${book.title}`);

      const searchRes = await apiJson(
        serverBase,
        `/api/reader/${book._id}/search?q=${encodeURIComponent(searchTerm)}&limit=5`,
        { headers: { Authorization: `Bearer ${studentToken}` } }
      );
      assert.strictEqual(searchRes.status, 200);
      assert(searchRes.json.data.results.length > 0, `Expected search hits for "${searchTerm}" in ${book.title}`);

      const indexedPages = await BookPageText.countDocuments({ book: book._id });
      bookMetrics.push({
        title: book.title,
        sourceType: fixture.sourceType,
        sizeKB: Math.round(fixture.sizeBytes / 1024),
        totalPages: book.totalPages,
        indexedPages,
        chapters: chapters.length,
        uploadMs,
        coldP1Ms: Math.round(coldP1.ms),
        warmP1Ms: Math.round(warmP1.ms),
        lastPageMs: Math.round(lastRender.ms),
        searchQuery: searchTerm,
        searchHits: searchRes.json.data.results.length,
      });
    }

    // Annotations & Reading Progress on Pride and Prejudice
    const targetBook = uploadedBooks[0].book;
    if (targetBook.coverImage) {
      const coverRes = await apiBinary(serverBase, `/uploads/${targetBook.coverImage}`);
      assert.strictEqual(coverRes.status, 200, `Cover image fetch failed: ${coverRes.status}`);
      assert(coverRes.contentType.startsWith('image/'), `Expected image cover content-type, got ${coverRes.contentType}`);
    }
    const epubBook = uploadedBooks.find((b) => b.fixture.sourceType === 'epub-upload').book;
    const epubCover = await apiBinary(serverBase, `/uploads/${epubBook.coverImage}`);
    assert.strictEqual(epubCover.status, 200, `Extracted EPUB cover fetch failed: ${epubCover.status}`);
    assert(epubCover.contentType.startsWith('image/'), `Expected image EPUB cover, got ${epubCover.contentType}`);

    // Concurrent page render stress check on 401-page Moby-Dick
    const mobyBook = uploadedBooks.find((b) => b.fixture.id === 'moby-dick').book;
    const stressPages = [2, 25, 77, 120, 180, 215, 260, 310, 360, 399];
    const stressStart = performance.now();
    const stressResults = await Promise.all(
      stressPages.map((p) => apiBinary(serverBase, `/api/reader/${mobyBook._id}/page/${p}?fmt=webp&dpr=1`, studentToken))
    );
    const stressTotalMs = Math.round(performance.now() - stressStart);
    for (const r of stressResults) {
      assert.strictEqual(r.status, 200, `Concurrent stress render failed with status ${r.status}`);
      assert(r.bytes > 1000, 'Concurrent stress render produced empty buffer');
    }

    const progPut = await apiJson(serverBase, `/api/progress/${targetBook._id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { pageNumber: 12 },
    });
    assert.strictEqual(progPut.status, 200);
    const progGet = await apiJson(serverBase, `/api/progress/${targetBook._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(progGet.json.data.progress.lastPageRead, 12);

    const bmAdd = await apiJson(serverBase, `/api/bookmarks/${targetBook._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { pageNumber: 12, label: 'Netherfield Ball' },
    });
    assert.strictEqual(bmAdd.status, 201);
    const bmList = await apiJson(serverBase, `/api/bookmarks/${targetBook._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(bmList.json.data.bookmarks.length, 1);

    const noteCreate = await apiJson(serverBase, `/api/notes/${targetBook._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { pageNumber: 12, content: 'Key conversation between Elizabeth and Darcy.' },
    });
    assert.strictEqual(noteCreate.status, 201);
    const noteId = noteCreate.json.data.note._id;
    const noteUpdate = await apiJson(serverBase, `/api/notes/${noteId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { content: 'Updated note: Austen irony in Chapter 3.' },
    });
    assert.strictEqual(noteUpdate.status, 200);
    const noteList = await apiJson(serverBase, `/api/notes/${targetBook._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(noteList.json.data.notes.length, 1);

    const hlCreate = await apiJson(serverBase, `/api/highlights/${targetBook._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        pageNumber: 1,
        region: { x: 0.1, y: 0.2, width: 0.5, height: 0.05 },
        color: 'yellow',
        note: 'Famous opening line',
      },
    });
    assert.strictEqual(hlCreate.status, 201);
    const hlList = await apiJson(serverBase, `/api/highlights/${targetBook._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(hlList.json.data.highlights.length, 1);
    const hlId = hlCreate.json.data.highlight._id;
    const hlDel = await apiJson(serverBase, `/api/highlights/${hlId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(hlDel.status, 200);
    const noteDel = await apiJson(serverBase, `/api/notes/${noteId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(noteDel.status, 200);

    // Doubt endpoint with regex metacharacters + placeholder AI fallback
    const doubtRes = await apiJson(serverBase, `/api/doubts/${targetBook._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { pageNumber: 1, question: 'What does (truth)? mean [here *all]?' },
    });
    assert.strictEqual(doubtRes.status, 201, `Doubt with regex characters failed: ${JSON.stringify(doubtRes.json)}`);
    assert(doubtRes.json.data.doubt.aiAnswer.includes('AI could not generate'), 'Placeholder AI key should gracefully degrade in doubts');

    // AI endpoints with placeholder key -> clean 503 + 0 quota burned
    const aiUsageBefore = await apiJson(serverBase, '/api/ai/usage', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(aiUsageBefore.status, 200);
    assert.strictEqual(aiUsageBefore.json.data.daily.used, 0);

    const aiExplain = await apiJson(serverBase, '/api/ai/explain', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { bookId: targetBook._id, pageNumber: 1, concept: 'Regency marriage norms' },
    });
    assert.strictEqual(aiExplain.status, 503, `Placeholder GEMINI_API_KEY should return 503 (got ${aiExplain.status})`);
    assert(
      /not configured/i.test(aiExplain.json.message || ''),
      `Expected clear unconfigured AI message, got: ${aiExplain.json.message}`
    );

    const aiSummarize = await apiJson(serverBase, '/api/ai/summarize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { bookId: targetBook._id, pageNumber: 1 },
    });
    assert.strictEqual(aiSummarize.status, 503);

    const aiUsageAfter = await apiJson(serverBase, '/api/ai/usage', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(aiUsageAfter.json.data.daily.used, 0, 'Failed 503 AI calls must not consume quota');

    // Vendor registration, encrypted bankDetails check, upload, approval, paid lock & Razorpay 503
    const vendorReg = await apiJson(serverBase, '/api/vendor/register', {
      method: 'POST',
      body: {
        email: 'publisher-realtest@studypathshala.local',
        password: 'VendorPass#2026',
        name: 'Real Publisher',
        phone: '+919876509999',
        businessName: 'Gutenberg Test Press',
        businessType: 'publisher',
        termsAccepted: true,
      },
    });
    assert.strictEqual(vendorReg.status, 201, `Vendor register failed: ${JSON.stringify(vendorReg.json)}`);
    const vendorId = vendorReg.json.data.vendor.id;

    // Approve vendor via admin, then log in as vendor
    const vendorApprove = await apiJson(serverBase, `/api/admin/vendors/${vendorId}/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(vendorApprove.status, 200, `Vendor approve failed: ${JSON.stringify(vendorApprove.json)}`);

    const vendorLogin = await apiJson(serverBase, '/api/vendor/login', {
      method: 'POST',
      body: { email: 'publisher-realtest@studypathshala.local', password: 'VendorPass#2026' },
    });
    assert.strictEqual(vendorLogin.status, 200, `Vendor login failed: ${JSON.stringify(vendorLogin.json)}`);
    const vendorToken = vendorLogin.json.data.token;

    // Update vendor bankDetails and check DB encryption
    const vendorUpdate = await apiJson(serverBase, '/api/vendor/me', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${vendorToken}` },
      body: {
        bankDetails: {
          accountHolderName: 'Real Publisher',
          accountNumber: '123456789012',
          ifscCode: 'SBIN0001234',
          upiId: 'publisher@upi',
        },
      },
    });
    assert.strictEqual(vendorUpdate.status, 200);
    const rawVendorDoc = await Vendor.collection.findOne({ _id: new mongoose.Types.ObjectId(vendorId) });
    assert(
      rawVendorDoc.bankDetails.accountNumber !== '123456789012' &&
        rawVendorDoc.bankDetails.accountNumber.includes(':'),
      'Vendor bankDetails.accountNumber must be AES-GCM encrypted in MongoDB'
    );

    // Vendor uploads paid Alice in Wonderland (previewPages=2), admin approves
    const aliceFixture = manifest.pdfs.find((p) => p.id === 'alice-in-wonderland');
    const vendorUpload = await uploadBookMultipart(
      serverBase,
      '/api/vendor/books',
      vendorToken,
      {
        title: 'Alice (Paid Vendor Edition)',
        author: 'Lewis Carroll',
        description: 'Vendor-uploaded paid edition test',
        category: catLiterature._id.toString(),
        isFree: 'false',
        price: '9900',
        previewPages: '2',
      },
      { pdfFile: aliceFixture.path }
    );
    assert.strictEqual(vendorUpload.status, 201);
    const paidBookId = vendorUpload.json.data.book._id;

    const adminApproveBook = await apiJson(serverBase, `/api/admin/vendor-books/${paidBookId}/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminApproveBook.status, 200);

    // Student can view preview page 2, locked on page 3, and order create returns graceful 503 with placeholder Razorpay
    const previewP2 = await apiBinary(serverBase, `/api/reader/${paidBookId}/page/2?fmt=webp&dpr=1`, studentToken);
    assert.strictEqual(previewP2.status, 200);
    const lockedP3 = await apiBinary(serverBase, `/api/reader/${paidBookId}/page/3?fmt=webp&dpr=1`, studentToken);
    assert.strictEqual(lockedP3.status, 403);

    const orderCreate = await apiJson(serverBase, '/api/orders/create', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { bookId: paidBookId },
    });
    assert.strictEqual(orderCreate.status, 503, `Placeholder Razorpay should return 503 (got ${orderCreate.status})`);
    assert(/not configured/i.test(orderCreate.json.message || ''), `Unexpected order error: ${orderCreate.json.message}`);

    console.log('[7/7] Running mocked Gemini AI service verification...');
    const mockedAi = await runMockedAiSanityCheck();

    console.log('\n=== REAL-BOOK E2E VERIFICATION PASSED ===');
    console.log(`Background text indexing finished in ${indexTotalMs} ms across ${uploadedBooks.length} books.`);
    console.log(`Moby-Dick 10-page concurrent render burst finished in ${stressTotalMs} ms.`);
    console.table(bookMetrics);
    console.log('Mocked Gemini sanity:', mockedAi);
    console.log('Conversion checks: EPUB -> 201 (outline chapters, extracted cover), TXT -> 201 (outline chapters).');
    console.log('Rejection checks: spoofed PDF, non-zip EPUB, EPUB without mimetype, binary TXT, non-UTF-8 TXT -> 400 (0 orphan files).');
    console.log('Placeholder key checks: AI -> 503 (0 quota used), Razorpay -> 503, Doubt regex + fallback -> 201.');
    console.log('Security checks: Vendor bankDetails AES-GCM encrypted in MongoDB, paid page 3 locked (403).');
  } finally {
    if (clientProc) clientProc.kill('SIGTERM');
    if (serverProc) serverProc.kill('SIGTERM');
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    if (mongod) await mongod.stop();
    if (fs.existsSync(ISOLATED_UPLOADS)) {
      fs.rmSync(ISOLATED_UPLOADS, { recursive: true, force: true });
    }
  }
}

run().catch((err) => {
  console.error('\n[REAL-BOOK VERIFICATION FAILED]', err);
  process.exit(1);
});
