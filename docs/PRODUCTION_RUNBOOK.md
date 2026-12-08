# Production runbook (single EC2 + GoDaddy + GitHub)

This runbook matches the current low-traffic deployment plan: **one EC2 instance** runs the Express API with **PM2**, serves the React/Vite build with **Nginx**, uses **MongoDB Atlas**, and points the GoDaddy domain directly to the EC2 Elastic IP.

```text
GitHub -> GitHub Actions -> EC2
EC2: Nginx serves client/dist and proxies /api to PM2 Node server
GoDaddy DNS -> EC2 Elastic IP
```

## 1) Readiness audit

- [ ] **Rotate any secret that ever appeared in git or chat**: GitHub PAT, Gemini key, JWT, Razorpay, DB password, etc.
- [ ] **No committed `.env` files**: only `.env.example` stays in git; real production values live on EC2 and GitHub Secrets.
- [ ] **Run checks before deploying**: `cd server && npm test`, `cd client && npm run lint && npm run build`.
- [ ] **Production env on EC2**: copy [server/production.env.example](../server/production.env.example) to `server/.env` and replace all placeholders (broader than `.env.example`).
- [ ] **Atlas network access**: attach an Elastic IP to EC2, then allowlist that IP in MongoDB Atlas.
- [ ] **CORS**: set `CLIENT_URL=https://studypathshala.com` or your final HTTPS domain.
- [ ] **OTP**: set `OTP_MODE=random` for production-style random OTPs; leaving it unset uses fixed `123456`.
- [ ] **Razorpay**: keep test keys until checkout and payment verification are tested end to end.
- [ ] **Razorpay webhook**: Dashboard → Webhooks → URL `https://<domain>/api/orders/webhook`, events `payment.captured`, `order.paid`, `payment.failed`. Put that webhook's secret (not the key secret) in `RAZORPAY_WEBHOOK_SECRET`. The one URL unlocks books and activates subscriptions when the browser never calls verify.
- [ ] **Client build env**: [client/production.env.example](../client/production.env.example) lists every `VITE_*` value (all public).
- [ ] **Log directory**: set `LOG_DIR=./logs` in `server/.env` when PM2 runs as `ubuntu` (cannot create `/var/log/studywithpathshala` without root). The app also auto-falls back to `server/logs` if `LOG_DIR` is not writable.

Minimum production `server/.env` values:

```env
NODE_ENV=production
PORT=5000
CLIENT_URL=https://studypathshala.com
LOG_DIR=./logs
MONGODB_URI=mongodb+srv://...
JWT_SECRET=...
ENCRYPTION_KEY=...
HEALTH_SECRET=...
OTP_MODE=random
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+91...
RAZORPAY_KEY_ID=...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
GEMINI_API_KEY=...
```

Required on the EC2 server/.env before deploy: OTP_MODE=random, Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER), and RAZORPAY_WEBHOOK_SECRET.

## 2) Launch EC2

- [ ] Region: choose `ap-south-1` if most users are in India.
- [ ] Instance: `t3.micro` or `t2.micro` is fine for 10-20 users; move to `t3.small` if PDF/rendering feels slow.
- [ ] OS: Ubuntu 22.04 LTS.
- [ ] Storage: start with 20 GB; increase if uploads stay on disk.
- [ ] Security group: allow `22` from your IP only, `80` from anywhere, `443` from anywhere. Do **not** expose port `5000`.
- [ ] Allocate and attach an **Elastic IP**.

First-time server setup:

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs nginx git certbot python3-certbot-nginx
sudo apt install -y build-essential libcairo2-dev libjpeg-dev libpango1.0-dev libgif-dev librsvg2-dev
sudo npm install -g pm2

sudo mkdir -p /var/www/studywithpathshala /var/log/pm2
sudo chown -R ubuntu:ubuntu /var/www/studywithpathshala /var/log/pm2
```

Clone and build once:

```bash
cd /var/www/studywithpathshala
git clone https://github.com/ajay7868/ai-study-book.git ai-study-book
cd ai-study-book

cd client
npm ci
cp production.env.example .env.production   # edit VITE_RAZORPAY_KEY_ID etc.
npm run build:production

cd ../server
npm ci --omit=dev
cp production.env.example .env
nano .env
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

Run the command printed by `pm2 startup`.

## 3) Configure Nginx

Use the checked-in template **[deploy/nginx-spa.example.conf](../deploy/nginx-spa.example.conf)** (copy to `/etc/nginx/sites-available/...`, edit `root` and `server_name`).

**If you see:** `rewrite or internal redirection cycle while internally redirecting to "/index.html"` — Nginx’s `root` is wrong or `client/dist/index.html` is missing. `try_files` falls back to `/index.html`; if that file is not found on disk, Nginx loops forever.

Fix:

1. Confirm the build exists: `ls -la /var/www/.../client/dist/index.html` (use your real deploy path, e.g. `.../ai-study-book/client/dist`).
2. Set `root` in the site config to that **directory** (no trailing slash required).
3. `sudo nginx -t && sudo systemctl reload nginx`.

Example `server` block (adjust paths and domains):

```nginx
server {
    listen 80;
    server_name studypathshala.com www.studypathshala.com;

    root /var/www/studywithpathshala/ai-study-book/client/dist;
    index index.html;
    client_max_body_size 50M;

    # ^~ prevents the static-extension regex from stealing /uploads/covers/*.jpg (would 404 from client/dist).
    location ^~ /api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location ^~ /uploads/ {
        proxy_pass http://127.0.0.1:5000/uploads/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location ~* \.(?:js|mjs|css|png|jpg|jpeg|gif|ico|svg|webp|woff2?|ttf|eot|map)$ {
        try_files $uri =404;
        expires 7d;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Do **not** add a second `rewrite` to `/index.html` in the same server for all URIs (that duplicates `try_files` and can also loop). After Certbot, check `sudo nginx -T` for duplicate `location /` or `error_page` lines pointing at `/index.html`.

Enable it:

```bash
sudo ln -s /etc/nginx/sites-available/studywithpathshala /etc/nginx/sites-enabled/studywithpathshala
sudo nginx -t
sudo systemctl reload nginx
```

### 502 Bad Gateway (Nginx)

Nginx returns **502** when it proxies to an upstream and gets no usable response: connection refused, reset, or upstream closed before sending headers.

**If the SPA loads but `/api/…` or `/uploads/…` is 502:** Node is not accepting connections where Nginx expects it.

1. `pm2 status` — the API app should be **online**. If **errored** or constantly restarting, run `pm2 logs <app-name>` (see `server/ecosystem.config.js` for the name).
2. From the server: `curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5000/api/health` — expect **200**. **Connection refused** means nothing is listening on that port (PM2 stopped, wrong `PORT`, or the process exited on boot — often MongoDB or env validation).
3. Run `sudo nginx -T` and confirm `proxy_pass` uses the same host/port as `PORT` in `server/.env` (default **5000**). Certbot sometimes duplicates `server` blocks; ensure the **HTTPS** block still proxies `/api/` and `/uploads/` to that upstream.

**If every URL (including `/`) returns 502:** the active site config is likely sending **all** traffic to Node (or to the wrong upstream). Our template serves `/` as static files and only proxies `/api/` and `/uploads/`. Compare your enabled config with [deploy/nginx-spa.example.conf](../deploy/nginx-spa.example.conf).

## 4) GoDaddy DNS + SSL

In GoDaddy DNS:

- [ ] `A` record `@` -> EC2 Elastic IP.
- [ ] `A` record `www` -> EC2 Elastic IP.
- [ ] Lower TTL before cutover if the domain is already live.

After DNS resolves:

```bash
sudo certbot --nginx -d studypathshala.com -d www.studypathshala.com
sudo certbot renew --dry-run
```

## 5) GitHub Actions deploy

The deploy workflow **builds the Vite client on the GitHub runner** (enough RAM), then runs `scripts/deploy-aws.sh`. That script uploads `client/dist` and the server source to EC2, runs `npm ci --omit=dev` in `server/`, and restarts the one PM2 process. It does not delete `server/uploads/`, `server/logs/`, `server/node_modules/`, or `server/.env`. Small EC2 instances often **OOM-kill** `vite build` (`Killed` with no stack trace); building on Actions avoids that.

Set these repo secrets in **GitHub -> Settings -> Secrets and variables -> Actions**:

```text
EC2_HOST=<elastic-ip-or-domain>
EC2_USER=ubuntu
EC2_SSH_KEY=<private key contents>
EC2_APP_DIR=/var/www/studywithpathshala/ai-study-book
VITE_API_URL=/api
VITE_RAZORPAY_KEY_ID=<public Razorpay key>
VITE_ADSENSE_CLIENT=<optional>
PROD_HEALTH_URL=https://studypathshala.com/api/health
```

`EC2_APP_DIR` must be the **absolute path to the git checkout root** (the folder that contains `client/` and `server/`). The workflow writes built assets to `$EC2_APP_DIR/client/dist`.

Deploy runs on push to `main` or `master`, and can also be started manually from GitHub Actions. The workflow runs `npm run deploy:aws`.

From a laptop, the same script is:

```bash
npm run deploy:aws
```

Set `EC2_HOST`, `EC2_SSH_KEY_PATH` (a PEM outside this repo), `EC2_APP_DIR`, and `PROD_HEALTH_URL`. `EC2_USER` defaults to `ubuntu`. Optional build vars use the same names as the secrets above: `VITE_API_URL`, `VITE_RAZORPAY_KEY_ID`, `VITE_ADSENSE_CLIENT`. The script refuses to ship if the server `.env` does not already have `OTP_MODE=random`, the Twilio keys, and `RAZORPAY_WEBHOOK_SECRET`. It prints missing key names only.

### Vite build shows `Killed` (no stack trace)

The Linux **OOM killer** stopped Node/Vite — common on **t2.micro** / **t3.micro** (~1 GiB RAM). **Prefer** letting GitHub Actions build the client (see above). If you must build on the instance:

1. Add **swap** (example: 2 GiB on Ubuntu):

```bash
sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

2. Or use a **larger** instance type for builds, or build on your laptop and `rsync` `client/dist/` to the server.

### Permission denied: Vite build (`node_modules/.vite-temp`) or `git pull` (`.git/FETCH_HEAD`)

If anything under the checkout was created as **root** (`sudo git clone`, `sudo git pull`, `sudo npm install`, etc.), the normal deploy user (**ubuntu**) cannot write there.

**Symptoms:** `EACCES` under `client/node_modules` during `npm run build`, or `error: cannot open '.git/FETCH_HEAD': Permission denied` on `git pull`.

**Fix on EC2** (adjust path to your checkout):

```bash
sudo chown -R ubuntu:ubuntu /var/www/studywithpathshala/ai-study-book
cd /var/www/studywithpathshala/ai-study-book && git pull
cd client && rm -rf node_modules && npm ci && npm run build
```

**Prevention:** do not use `sudo` with `git` or `npm` inside the app directory. Use `ubuntu` for clone, pull, and installs. The GitHub deploy job runs as `EC2_USER` over SSH without sudo.

The client `build` script uses `--configLoader native` so Vite does not bundle the config into `node_modules/.vite-temp`; you still need a normal, user-owned `node_modules` for dependencies and the rest of the build.

## 6) Smoke test

After deploy:

```bash
API_BASE=https://studypathshala.com FRONTEND_URL=https://studypathshala.com ./scripts/smoke-check.sh
```

Manual checks:

- [ ] Register / login / OTP.
- [ ] Book list, book detail, reader, PDF page load.
- [ ] Upload PDF + cover from vendor/admin if applicable.
- [ ] Razorpay test checkout + verify.
- [ ] Admin, vendor, teacher critical paths.
- [ ] AI endpoint if `GEMINI_API_KEY` is configured.

## 7) Operations

- Logs: `pm2 logs studywithpathshala-api`, `sudo tail -f /var/log/nginx/error.log`.
- Restart app: `cd /var/www/studywithpathshala/ai-study-book/server && pm2 restart studywithpathshala-api --update-env`.
- Rollback: `git checkout <previous-good-commit>`, rebuild `client`, reinstall `server`, restart PM2.
- Disk full: clean old logs/builds, archive uploads, or expand EBS.
- Secret leak: revoke at provider, rotate EC2 `.env` and GitHub Secrets, then restart PM2.

### One-off data steps (run from `server/` on the box, after a backup)

- **Text indexes** (`language` codes like `hi`/`mr` used to break page-text and book inserts): the API rebuilds the `books` and `bookpagetexts` text indexes on startup when their options are outdated. To check or run it deliberately: `npm run db:text-indexes` (check) / `npm run db:text-indexes -- --apply`. `$text` search is unavailable for the seconds each rebuild takes.
- **Escaped text from before Dec 2026**: the API used to HTML-escape every request field, so older titles, notes, names, etc. may show `&amp;`, `&lt;`, `&#x27;`. `npm run db:unescape-legacy-html` lists affected collections/ids (no values); add `-- --apply` to fix them. Run it **once** (a second run would also decode text users typed literally after the fix). Passwords need nothing: login accepts both the typed and the old escaped form.

## 8) Book formats (PDF, EPUB, TXT)

Admin, vendor, teacher and university uploads accept **PDF**, **EPUB** and **UTF-8 TXT** in the same `pdfFile` field (`MAX_PDF_SIZE` applies to all three). EPUB and TXT are converted to PDF on the server at upload time, so the reader, previews, watermark, search index and AI page text work the same way for every book. The converted PDF is what gets stored; the original EPUB/TXT is not kept. `Book.sourceFormat` records the original format.

- **Chapters**: EPUB chapters come from the table of contents (EPUB 3 nav or EPUB 2 NCX). TXT chapters come from headings like `CHAPTER I`, `PART TWO`, `PROLOGUE` and `अध्याय 1`. Both become PDF outline entries, so the reader's chapter list works.
- **Cover**: when no cover image is uploaded, the EPUB's cover image is used.
- **Fonts**: Noto Sans and Noto Sans Devanagari are bundled (Latin, Greek, Cyrillic and Hindi/Marathi). For other scripts (e.g. CJK), install the fonts on the box and list them in `BOOK_FONT_PATHS` (comma-separated `.ttf`/`.otf`/`.ttc` paths). Characters with no font glyph are logged as a warning at upload time.
- **Rejected with 400**: EPUBs that aren't zip archives, have no `application/epub+zip` mimetype entry, or are DRM-protected; TXT files that aren't valid UTF-8 or contain binary data; anything that would exceed `BOOK_CONVERT_MAX_PAGES` or `BOOK_CONVERT_TIMEOUT_MS`. Partial files are removed.
- Conversion runs on a worker thread, one at a time per API process. A large novel takes a few seconds.

## 9) Running more than one API process

The default is **one** PM2 process (`PM2_INSTANCES=1`, fork mode). To run more (`PM2_INSTANCES=2`, or `max` for one per CPU, which switches PM2 to cluster mode), or more than one server behind a load balancer, set up **both** of the following first. The API logs a startup warning if either is missing.

1. **Redis** (`REDIS_URL=redis://...`, e.g. ElastiCache or a local `redis-server`). Rate limits and the abuse counter live in Redis, so the limits hold across processes. Without it, each process counts separately, so the effective limit is N times the configured one. If Redis becomes unreachable, the limiters fail open (requests are allowed) rather than returning errors.
2. **Object storage** (`STORAGE_PROVIDER=s3` plus `STORAGE_BUCKET`, `STORAGE_REGION`, and credentials or an instance role). Book PDFs and covers are uploaded to the bucket before the book record is saved. Any process can serve them: it downloads a PDF into its render cache, or a cover into `uploads/covers/`, the first time it needs one. Page renders are also stored in the bucket. Deleting a book removes its objects, and replacing a book's PDF removes the old PDF object.

Steps:

```bash
cd /var/www/studywithpathshala/ai-study-book/server
# in .env: REDIS_URL=..., STORAGE_PROVIDER=s3, STORAGE_BUCKET=..., PM2_INSTANCES=2
pm2 delete studywithpathshala-api   # exec_mode changes need a fresh start, not a restart
pm2 start ecosystem.config.js && pm2 save
pm2 logs studywithpathshala-api --lines 50   # no "[ENV] PM2_INSTANCES=..." warning
```

Still per process (fine as is, but worth knowing):

- The text index for a newly uploaded book is built by the process that received the upload.
- Each process has its own render queue and conversion queue (one conversion at a time per process).
- Book audio files (`audioFile`) are read from local disk first. With S3 they are served through a short-lived signed URL when the local file is missing.
- PM2 cluster processes write to the same log files (`merge_logs`). Winston file logs (`LOG_DIR`) are shared too.
