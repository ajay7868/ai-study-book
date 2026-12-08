const fs = require('fs');
const path = require('path');
const objectStorage = require('../services/objectStorageService');

const COVER_NAME = /^[\w-]+\.(jpe?g|png|gif|webp)$/i;
const CONTENT_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' };

/**
 * Runs after express.static for /uploads/covers. With STORAGE_PROVIDER=s3 a cover
 * uploaded on another instance is only in object storage: serve it from there and
 * keep a local copy so the next request is a static hit.
 */
const coverFallback = (localDir) => async (req, res, next) => {
  const name = req.params.file;
  if (!objectStorage.s3Enabled || !COVER_NAME.test(name || '')) return next();
  let buffer;
  try {
    buffer = await objectStorage.getBuffer(`covers/${name}`);
  } catch {
    return next();
  }
  fs.promises.mkdir(localDir, { recursive: true })
    .then(() => fs.promises.writeFile(path.join(localDir, name), buffer))
    .catch(() => {});
  const ext = path.extname(name).slice(1).toLowerCase();
  res.set({ 'Content-Type': CONTENT_TYPES[ext], 'Cache-Control': 'public, max-age=86400' });
  return res.send(buffer);
};

module.exports = { coverFallback };
