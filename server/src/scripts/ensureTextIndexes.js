/**
 * Check / rebuild the Book and BookPageText text indexes so `language` values MongoDB
 * can't stem (hi, mr, bn, ta, ...) no longer break inserts. The API also does this on
 * startup; use this to run it deliberately (e.g. before a deploy, or if startup logged
 * a failure).
 *
 * Check only:  npm run db:text-indexes
 * Rebuild:     npm run db:text-indexes -- --apply
 */
const { connectForScript, disconnectScript } = require('./scriptMongo');
const { ensureTextIndexes } = require('../services/textIndexService');

(async () => {
  const apply = process.argv.includes('--apply');
  try {
    await connectForScript();
    const results = await ensureTextIndexes({ apply });
    console.log('Text indexes:', results);
    if (!apply && Object.values(results).some((r) => r !== 'ok' && r !== 'none')) {
      console.log('Re-run with --apply to rebuild. $text search is unavailable for the few seconds each rebuild takes.');
    }
    await disconnectScript();
    process.exit(0);
  } catch (err) {
    console.error('Text index check failed:', err.message);
    try { await disconnectScript(); } catch { /* ignore */ }
    process.exit(1);
  }
})();
