/**
 * One-off cleanup: until Dec 2026 the request middleware HTML-escaped every string
 * in req.body (& < > " ' became &amp; &lt; &gt; &quot; &#x27;). The client renders
 * text through React, so those rows now show literal "&amp;" etc. This reverses one
 * escaping pass on user-entered fields only.
 *
 * Dry run (default, writes nothing):  node src/scripts/unescapeLegacyHtml.js
 * Apply:                              node src/scripts/unescapeLegacyHtml.js --apply
 *
 * Take a backup first and run it exactly once: a second run would also decode text
 * a user typed literally as "&amp;" after the fix shipped.
 *
 * Not touched: passwords (login accepts the legacy escaped hash form), OTPs, tokens,
 * encrypted bank fields, file paths, AI output (Doubt.aiAnswer, AuthorQA answers
 * from models), PDF text, and seeded/scripted data that never went through the API.
 * Output lists collection, document id, and field names only — never values.
 */
const mongoose = require('mongoose');
const { unescapeLegacyHtml } = require('../utils/html');

const FIELDS_BY_MODEL = {
  Book: ['title', 'author', 'description'],
  Note: ['content', 'tags'],
  Highlight: ['note'],
  Review: ['text'],
  Doubt: ['question'],
  ChapterForum: ['title', 'content', 'tags'],
  AuthorQA: ['question', 'replies.content'],
  Collection: ['name', 'description'],
  ReadingList: ['title', 'description'],
  StudyGroup: ['name', 'description'],
  Flashcard: ['front', 'back', 'tags'],
  UserFeedback: ['message'],
  Bookmark: ['label'],
  PageExamTag: ['label'],
  ReadingChallenge: ['title'],
  GroupChallenge: ['title'],
  Promotion: ['title'],
  Category: ['name', 'description'],
  SubscriptionPlan: ['name', 'description', 'features'],
  Stream: ['name', 'description'],
  Semester: ['name'],
  Course: ['name', 'description'],
  UniversityInviteCode: ['label'],
  User: ['name'],
  Vendor: ['name', 'businessName', 'description', 'website', 'rejectionReason', 'bankDetails.accountName', 'bankDetails.bankName'],
  Teacher: ['name', 'department', 'designation'],
  Admin: ['name'],
  Notification: ['title', 'message'],
};

const decodeDeep = (value) => {
  if (typeof value === 'string') return unescapeLegacyHtml(value);
  if (Array.isArray(value)) return value.map(decodeDeep);
  return value;
};

// Returns the decoded top-level value when anything under `path` changed, else undefined.
const decodePath = (doc, path) => {
  const [top, ...rest] = path.split('.');
  const current = doc[top];
  if (current === undefined || current === null) return undefined;

  if (!rest.length) {
    const next = decodeDeep(current);
    return JSON.stringify(next) === JSON.stringify(current) ? undefined : next;
  }

  const sub = rest.join('.');
  const decodeChild = (child) => {
    if (!child || typeof child !== 'object') return child;
    const changed = decodePath(child, sub);
    return changed === undefined ? child : { ...child, [sub.split('.')[0]]: changed };
  };
  const next = Array.isArray(current) ? current.map(decodeChild) : decodeChild(current);
  return JSON.stringify(next) === JSON.stringify(current) ? undefined : next;
};

async function unescapeLegacyData({ apply = false, log = console.log } = {}) {
  const summary = {};
  for (const [modelName, paths] of Object.entries(FIELDS_BY_MODEL)) {
    const Model = mongoose.models[modelName] || require(`../models/${modelName}`);
    const collection = Model.collection;
    const projection = Object.fromEntries(paths.map((p) => [p.split('.')[0], 1]));
    const filter = {
      $or: paths.map((p) => ({ [p]: { $regex: '&(amp|lt|gt|quot|#x27);' } })),
    };

    let changedDocs = 0;
    const cursor = collection.find(filter, { projection });
    for await (const doc of cursor) {
      const $set = {};
      for (const p of paths) {
        const next = decodePath(doc, p);
        if (next !== undefined) $set[p.split('.')[0]] = next;
      }
      if (!Object.keys($set).length) continue;
      changedDocs += 1;
      log(`${apply ? 'fix' : 'would fix'} ${collection.collectionName} ${doc._id} [${Object.keys($set).join(', ')}]`);
      if (apply) await collection.updateOne({ _id: doc._id }, { $set });
    }
    if (changedDocs) summary[collection.collectionName] = changedDocs;
  }
  return summary;
}

if (require.main === module) {
  const { connectForScript, disconnectScript } = require('./scriptMongo');
  const apply = process.argv.includes('--apply');
  (async () => {
    try {
      await connectForScript();
      const summary = await unescapeLegacyData({ apply });
      console.log(`${apply ? 'Updated' : 'Dry run — would update'}:`, summary);
      if (!apply) console.log('Re-run with --apply after taking a backup.');
      await disconnectScript();
      process.exit(0);
    } catch (err) {
      console.error('Legacy HTML cleanup failed:', err.message);
      try { await disconnectScript(); } catch { /* ignore */ }
      process.exit(1);
    }
  })();
}

module.exports = { unescapeLegacyData, FIELDS_BY_MODEL };
