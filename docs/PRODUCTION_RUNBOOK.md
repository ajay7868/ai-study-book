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
- [ ] **Production env on EC2**: create `/var/www/studywithpathshala/server/.env` from `server/.env.example`.
- [ ] **Atlas network access**: attach an Elastic IP to EC2, then allowlist that IP in MongoDB Atlas.
- [ ] **CORS**: set `CLIENT_URL=https://studywithpathshala.com` or your final HTTPS domain.
- [ ] **OTP**: set `OTP_MODE=random` for production-style random OTPs; leaving it unset uses fixed `123456`.
- [ ] **Razorpay**: keep test keys until checkout and payment verification are tested end to end.

Minimum production `server/.env` values:

```env
NODE_ENV=production
PORT=5000
CLIENT_URL=https://studywithpathshala.com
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

Create `/etc/nginx/sites-available/studywithpathshala`:

```nginx
server {
    listen 80;
    server_name studywithpathshala.com www.studywithpathshala.com;

    root /var/www/studywithpathshala/client/dist;
    index index.html;
    client_max_body_size 50M;

    location /api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:5000/uploads/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable it:

```bash
sudo ln -s /etc/nginx/sites-available/studywithpathshala /etc/nginx/sites-enabled/studywithpathshala
sudo nginx -t
sudo systemctl reload nginx
```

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

The deploy workflow builds the Vite client on EC2, installs backend production dependencies, and restarts PM2.

Set these repo secrets in **GitHub -> Settings -> Secrets and variables -> Actions**:

```text
EC2_HOST=<elastic-ip-or-domain>
EC2_USER=ubuntu
EC2_SSH_KEY=<private key contents>
EC2_APP_DIR=/var/www/studywithpathshala
VITE_API_URL=/api
VITE_RAZORPAY_KEY_ID=<public Razorpay key>
VITE_ADSENSE_CLIENT=<optional>
PROD_HEALTH_URL=https://studywithpathshala.com/api/health
```

Deploy runs on push to `main` or `master`, and can also be started manually from GitHub Actions.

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
