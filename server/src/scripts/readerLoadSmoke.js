/* eslint-disable no-console */
const { performance } = require('perf_hooks');

async function run() {
  const base = process.env.API_BASE || 'http://localhost:5000';
  const bookId = process.env.BOOK_ID;
  const page = process.env.PAGE || '1';
  const token = process.env.TOKEN || '';
  const concurrency = Math.max(1, parseInt(process.env.CONCURRENCY || '10', 10));
  const rounds = Math.max(1, parseInt(process.env.ROUNDS || '5', 10));
  const fmt = process.env.FMT || 'webp';
  const dpr = process.env.DPR || '2';

  if (!bookId) {
    throw new Error('BOOK_ID is required. Example: BOOK_ID=<id> npm run reader:load:smoke');
  }

  const url = `${base}/api/reader/${bookId}/page/${page}?fmt=${encodeURIComponent(fmt)}&dpr=${encodeURIComponent(dpr)}`;
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let ok = 0;
  let fail = 0;
  let bytes = 0;
  const times = [];

  for (let r = 0; r < rounds; r++) {
    const workers = Array.from({ length: concurrency }, async () => {
      const started = performance.now();
      try {
        const res = await fetch(url, { headers });
        const buf = Buffer.from(await res.arrayBuffer());
        const elapsed = performance.now() - started;
        if (res.ok) {
          ok += 1;
          bytes += buf.length;
          times.push(elapsed);
        } else {
          fail += 1;
        }
      } catch {
        fail += 1;
      }
    });
    await Promise.all(workers);
  }

  times.sort((a, b) => a - b);
  const p50 = times.length ? times[Math.floor(times.length * 0.5)] : 0;
  const p95 = times.length ? times[Math.floor(times.length * 0.95)] : 0;
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;

  console.log('Reader load smoke result');
  console.log(`URL: ${url}`);
  console.log(`Requests: ${ok + fail}, success: ${ok}, fail: ${fail}`);
  console.log(`Bytes transferred: ${Math.round(bytes / 1024)} KB`);
  console.log(`Latency ms -> avg: ${avg.toFixed(1)} p50: ${p50.toFixed(1)} p95: ${p95.toFixed(1)}`);
}

run().catch((err) => {
  console.error('[reader:load:smoke] failed:', err.message);
  process.exit(1);
});
