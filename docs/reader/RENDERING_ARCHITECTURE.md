# Reader Rendering Architecture

This document captures the current hybrid reader mechanism and how to operate it in production.

## Quality and Rendering

- Primary quality path: browser reads page images rendered from PDF using `dpr` and preferred format.
- Fallback formats: `webp` (default), `jpeg`, `png`.
- Render cache key includes:
  - book id
  - page number
  - effective scale
  - output format
  - PDF version tag

This avoids stale or low-quality caches when a PDF is replaced.

## Storage and CDN

- Local mode: render cache stored under `uploads/renders`.
- S3 mode (`STORAGE_PROVIDER=s3`):
  - Derivatives written to object storage under `renders/<bookId>/...`
  - Optional CDN hostname via `STORAGE_CDN_BASE_URL`
  - Signed URL TTL controlled by `STORAGE_SIGNED_URL_TTL_SEC`

Original PDF sync can be enabled by storage credentials; keys are versioned:
`books/<bookId>/v<version>/original.pdf`

## Search Inside Books

- Page text is extracted and stored in `BookPageText`.
- Indexing is triggered after uploads and PDF replacements.
- Reader API:
  - `GET /api/reader/:bookId/search?q=term`
  - `GET /api/reader/:bookId/page/:pageNum/text`

Access control still follows existing preview/full/university rules.

## Reader UX (Kindle-like direction)

- Progressive loading and next-page prefetch remain active in the reader.
- Search panel supports in-book keyword lookup and page jumps.
- Offline manifest now points to HiDPI WebP pages by default.

## Audit and Load Test Commands

Server scripts:

- Render quality audit:
  - `npm run reader:audit -- <bookIdOrSlug>`
- Reader load smoke:
  - `BOOK_ID=<id> TOKEN=<jwt> API_BASE=http://localhost:5000 npm run reader:load:smoke`

Recommended production checks:

- Compare p95 latency for `fmt=webp` at `dpr=2` versus `fmt=png`.
- Verify object-storage hit ratio for repeated page reads.
- Confirm search response p95 under concurrent reader traffic.
