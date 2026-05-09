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
- [ ] **CORS**: set `CLIENT_URL=https://studywithpathshala.com` or your final HTTPS domain.
- [ ] **OTP**: set `OTP_MODE=random` for production-style random OTPs; leaving it unset uses fixed `123456`.
- [ ] **Razorpay**: keep test keys until checkout and payment verification are tested end to end.
- [ ] **Log directory**: set `LOG_DIR=./logs` in `server/.env` when PM2 runs as `ubuntu` (cannot create `/var/log/studywithpathshala` without root). The app also auto-falls back to `server/logs` if `LOG_DIR` is not writable.

Minimum production `server/.env` values:

```env
NODE_ENV=production
PORT=5000
CLIENT_URL=https://studywithpathshala.com
LOG_DIR=./logs
MONGODB_URI=mongodb+srv://...
JWT_SECRET=...
ENCRYPTION_KEY=...
HEALTH_SECRET=...
OTP_MODE=random
RAZORPAY_KEY_ID=...
RAZORPAY_KEY_SECRET=...
GEMINI_API_KEY=...
```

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
cd /var/www
git clone https://github.com/ajay7868/ai-study-book.git studywithpathshala
cd studywithpathshala

cd client
npm ci
printf "VITE_API_URL=/api\nVITE_RAZORPAY_KEY_ID=YOUR_KEY\n" > .env
npm run build

cd ../server
npm ci --omit=dev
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
sudo certbot --nginx -d studywithpathshala.com -d www.studywithpathshala.com
sudo certbot renew --dry-run
```

## 5) GitHub Actions deploy

The deploy workflow **builds the Vite client on the GitHub runner** (enough RAM), uploads `client/dist` to EC2, then SSHs in to `git pull`, `npm ci` in `server/`, and restarts PM2. Small EC2 instances often **OOM-kill** `vite build` (`Killed` with no stack trace); building on Actions avoids that.

Set these repo secrets in **GitHub -> Settings -> Secrets and variables -> Actions**:

```text
EC2_HOST=<elastic-ip-or-domain>
EC2_USER=ubuntu
EC2_SSH_KEY=<private key contents>
EC2_APP_DIR=/var/www/studywithpathshala/ai-study-book
VITE_API_URL=/api
VITE_RAZORPAY_KEY_ID=<public Razorpay key>
VITE_ADSENSE_CLIENT=<optional>
PROD_HEALTH_URL=https://studywithpathshala.com/api/health
```

`EC2_APP_DIR` must be the **absolute path to the git checkout root** (the folder that contains `client/` and `server/`). The workflow writes built assets to `$EC2_APP_DIR/client/dist`.

Deploy runs on push to `main` or `master`, and can also be started manually from GitHub Actions.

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
API_BASE=https://studywithpathshala.com FRONTEND_URL=https://studywithpathshala.com ./scripts/smoke-check.sh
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
- Restart app: `cd /var/www/studywithpathshala/server && pm2 restart studywithpathshala-api --update-env`.
- Rollback: `git checkout <previous-good-commit>`, rebuild `client`, reinstall `server`, restart PM2.
- Disk full: clean old logs/builds, archive uploads, or expand EBS.
- Secret leak: revoke at provider, rotate EC2 `.env` and GitHub Secrets, then restart PM2.
