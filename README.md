# ai-study-book

Full-stack **Book Reader Platform** (StudyWithPathShala): React + Vite (`client/`), Node + Express (`server/`). This README assumes the app lives at the **repository root** (see `scripts/move-to-repo-root.sh` if you still have a nested `bookreader-platform/` folder).

## Quick start

```bash
npm run install:all
npm run dev
```

- **Client:** `client/` — Vite dev server (often port 5173)
- **Server:** `server/` — copy `server/.env.example` to `server/.env`
- **Client env:** copy `client/.env.example` to `client/.env` (set `VITE_API_URL` to your API, e.g. `http://localhost:5001/api`)

## Production deployment

- **Server env (full template):** [server/production.env.example](server/production.env.example) — on EC2: `cd server && cp production.env.example .env` then edit secrets and domains.
- **Client build env:** [client/production.env.example](client/production.env.example) — for production `npm run build` / GitHub `VITE_*` secrets.
- **Step-by-step runbook:** [docs/PRODUCTION_RUNBOOK.md](docs/PRODUCTION_RUNBOOK.md) (single EC2, Nginx, PM2, GoDaddy DNS, Atlas, CI/CD).
- **Longer walkthrough:** [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)
- **CI:** GitHub Actions [`.github/workflows/ci.yml`](.github/workflows/ci.yml) — tests + client lint/build on PRs / `main`.
- **Deploy:** [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) — SSH deploy to EC2, build `client/dist`, restart API with PM2.
- **Post-deploy script:** `scripts/smoke-check.sh` (set `API_BASE` and optional `FRONTEND_URL`).
- **Book uploads:** PDF, EPUB and UTF-8 TXT. EPUB/TXT are converted to PDF on upload (chapters, EPUB cover, Hindi fonts). See [runbook §8](docs/PRODUCTION_RUNBOOK.md#8-book-formats-pdf-epub-txt).
- **More than one API process** (`PM2_INSTANCES` > 1) needs `REDIS_URL` and `STORAGE_PROVIDER=s3`. See [runbook §9](docs/PRODUCTION_RUNBOOK.md#9-running-more-than-one-api-process).

## GitHub

[github.com/ajay7868/ai-study-book](https://github.com/ajay7868/ai-study-book)

## Moving from a nested `bookreader-platform/` layout

If your clone still has the app under `bookreader-platform/`, run **once** from the repo root:

```bash
bash bookreader-platform/scripts/move-to-repo-root.sh
```

After that, the same script lives at `scripts/move-to-repo-root.sh` (you normally do not run it again). The script refuses to overwrite existing names at the repo root. Then: `git add -A`, commit, and push.
