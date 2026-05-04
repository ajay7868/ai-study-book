/**
 * Move everything from bookreader-platform/ to the parent Git repo root, then
 * remove the empty bookreader-platform directory. Same behavior as .sh version.
 *
 *   node bookreader-platform/scripts/move-to-repo-root.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SUB = path.resolve(__dirname, '..');
const REPO = path.resolve(SUB, '..');

function exists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

if (!exists(path.join(REPO, '.git'))) {
  console.error(`Error: not a git repo: ${REPO}`);
  process.exit(1);
}

if (exists(path.join(SUB, '.git'))) {
  console.error('Error: nested .git inside bookreader-platform — aborting.');
  process.exit(1);
}

const names = fs.readdirSync(SUB);
let moved = 0;
for (const name of names) {
  const from = path.join(SUB, name);
  const to = path.join(REPO, name);
  if (exists(to)) {
    console.error(`Error: target already exists — refusing to overwrite: ${to}`);
    process.exit(1);
  }
  fs.renameSync(from, to);
  moved += 1;
}

try {
  fs.rmdirSync(SUB);
} catch (e) {
  console.error(`Error: could not remove ${SUB}:`, e.message);
  process.exit(1);
}

console.log(`Done. Moved ${moved} entries into ${REPO}`);
console.log('Next: cd to repo root, then git status && git add -A && git commit');
