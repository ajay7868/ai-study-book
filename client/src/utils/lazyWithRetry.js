import { lazy } from 'react';

const RELOAD_FLAG = 'chunk-reload-attempted';

const CHUNK_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading chunk [\w-]+ failed/i;

export function isChunkLoadError(error) {
  return error?.name === 'ChunkLoadError' || CHUNK_ERROR_PATTERN.test(error?.message || '');
}

// After a redeploy, old hashed chunks are gone; reload once to pick up the new index.html.
// The session flag prevents a reload loop when the chunk is genuinely unreachable.
export default function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      const mod = await importer();
      sessionStorage.removeItem(RELOAD_FLAG);
      return mod;
    } catch (error) {
      if (isChunkLoadError(error) && !sessionStorage.getItem(RELOAD_FLAG)) {
        sessionStorage.setItem(RELOAD_FLAG, '1');
        window.location.reload();
        return new Promise(() => {});
      }
      throw error;
    }
  });
}
