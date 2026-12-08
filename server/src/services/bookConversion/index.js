/**
 * EPUB / TXT → PDF conversion so uploads reuse the PDF reader pipeline
 * (page renders, previews, watermark, text index, outline chapters, AI page text).
 *
 * convertBookFile runs in the calling thread; convertBookFileInWorker runs it on a
 * worker thread so a large book does not block the API event loop.
 */
const fs = require('fs');
const path = require('path');
const { Worker } = require('worker_threads');
const ConversionError = require('./conversionError');
const { parseTxt } = require('./txtSource');
const { parseEpub } = require('./epubSource');
const { composePdf } = require('./pdfComposer');

const SUPPORTED_FORMATS = ['epub', 'txt'];

/**
 * @param {object} job
 * @param {'epub'|'txt'} job.format
 * @param {string} job.inputPath
 * @param {string} job.outputPath  Where the PDF is written.
 * @param {string} [job.coverOutputBase]  Extracted EPUB cover is written to `${base}${ext}`.
 * @param {string} [job.title]
 * @param {string} [job.author]
 * @param {number} [job.maxPages]
 * @param {number} [job.maxCoverBytes]
 * @param {string[]} [job.fontPaths]
 */
async function convertBookFile(job) {
  if (!SUPPORTED_FORMATS.includes(job.format)) throw new ConversionError(`Unsupported book format: ${job.format}`);
  const buffer = await fs.promises.readFile(job.inputPath);
  const source = job.format === 'epub'
    ? await parseEpub(buffer, { maxCoverBytes: job.maxCoverBytes })
    : parseTxt(buffer);

  const fallbackTitle = path.basename(job.inputPath, path.extname(job.inputPath));
  const meta = {
    title: String(job.title || '').trim() || source.title || fallbackTitle,
    author: String(job.author || '').trim() || source.author || '',
    language: source.language || '',
  };

  const result = await composePdf({
    blocks: source.blocks,
    meta,
    cover: source.cover,
    outputPath: job.outputPath,
    maxPages: job.maxPages,
    fontPaths: job.fontPaths,
  });

  let coverPath = null;
  if (source.cover && job.coverOutputBase) {
    coverPath = `${job.coverOutputBase}${source.cover.ext}`;
    await fs.promises.writeFile(coverPath, source.cover.buffer);
  }

  return {
    ...result,
    coverPath,
    coverMimeType: source.cover ? source.cover.mimeType : null,
    metadata: { title: source.title || '', author: source.author || '', language: source.language || '' },
  };
}

let active = 0;
const waiting = [];
const MAX_CONCURRENT = 1;

async function withSlot(fn) {
  if (active >= MAX_CONCURRENT) await new Promise((resolve) => waiting.push(resolve));
  active += 1;
  try {
    return await fn();
  } finally {
    active -= 1;
    const next = waiting.shift();
    if (next) next();
  }
}

function runWorker(job, timeoutMs) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'worker.js'), {
      workerData: job,
      resourceLimits: { maxOldGenerationSizeMb: 768 },
    });
    let settled = false;
    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(value);
    };
    const timer = setTimeout(() => {
      worker.terminate().catch(() => {});
      settle(reject, new ConversionError('Book conversion timed out. The file may be too large or malformed.'));
    }, timeoutMs);
    worker.on('message', (msg) => {
      if (msg && msg.ok) settle(resolve, msg.result);
      else settle(reject, new ConversionError(msg?.error?.message || 'Book conversion failed', msg?.error?.statusCode || 400));
    });
    worker.on('error', (err) => {
      const oom = err && err.code === 'ERR_WORKER_OUT_OF_MEMORY';
      settle(reject, new ConversionError(oom ? 'Book is too large to convert' : `Book conversion failed: ${err.message}`));
    });
    worker.on('exit', (code) => {
      if (code !== 0) settle(reject, new ConversionError('Book conversion failed unexpectedly'));
    });
  });
}

/** Same contract as convertBookFile, on a worker thread with a timeout. */
function convertBookFileInWorker(job, { timeoutMs = 180000 } = {}) {
  return withSlot(() => runWorker(job, timeoutMs));
}

module.exports = { convertBookFile, convertBookFileInWorker, ConversionError, SUPPORTED_FORMATS };
