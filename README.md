# ai-study-book

Full-stack **Book Reader Platform** (StudyWithPathShala): React + Vite (`client/`), Node + Express (`server/`). This README assumes the app lives at the **repository root** (see `scripts/move-to-repo-root.sh` if you still have a nested `bookreader-platform/` folder).

## Quick start

```bash
npm run install:all
npm run dev
```

- **Client:** `client/` — Vite dev server (often port 5173)
- **Server:** `server/` — copy `server/.env.example` to `server/.env`

## GitHub

[github.com/ajay7868/ai-study-book](https://github.com/ajay7868/ai-study-book)

## Moving from a nested `bookreader-platform/` layout

If your clone still has the app under `bookreader-platform/`, run **once** from the repo root:

```bash
bash bookreader-platform/scripts/move-to-repo-root.sh
```

After that, the same script lives at `scripts/move-to-repo-root.sh` (you normally do not run it again). The script refuses to overwrite existing names at the repo root. Then: `git add -A`, commit, and push.
