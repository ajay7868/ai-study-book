# StudyWithPathShala - Single EC2 Deployment Guide

For the concise checklist, see **[docs/PRODUCTION_RUNBOOK.md](docs/PRODUCTION_RUNBOOK.md)**.

This guide follows the current deployment approach for a single-repo, low-traffic app:

```text
GitHub -> GitHub Actions -> EC2
EC2: Nginx serves React/Vite client/dist and proxies /api to Express via PM2
GoDaddy DNS -> EC2 Elastic IP
MongoDB Atlas -> database
```

This keeps the setup cheap and easy to operate. Add S3, CloudFront, RDS, ECS, or Docker later only when traffic and operational needs justify it.

## 1. Launch EC2

Use:

- Ubuntu 22.04 LTS.
- `t3.micro` or `t2.micro` for 10-20 users; upgrade to `t3.small` if PDF rendering or uploads are slow.
- 20 GB EBS to start.
- Elastic IP attached to the instance.

Security group:

| Port | Source | Purpose |
| ---- | ------ | ------- |
| 22 | Your IP only | SSH |
| 80 | `0.0.0.0/0` | HTTP / Certbot |
| 443 | `0.0.0.0/0` | HTTPS |

Do not expose backend port `5000` publicly. Nginx should be the only public entry point.

## 2. Install server packages

SSH into EC2:

```bash
ssh -i your-key.pem ubuntu@YOUR_EC2_IP
```

Install Node.js 20, Nginx, PM2, Certbot, Git, and native dependencies used by `canvas`:

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs nginx git certbot python3-certbot-nginx
sudo apt install -y build-essential libcairo2-dev libjpeg-dev libpango1.0-dev libgif-dev librsvg2-dev
sudo npm install -g pm2

sudo mkdir -p /var/www/studywithpathshala /var/log/pm2
sudo chown -R ubuntu:ubuntu /var/www/studywithpathshala /var/log/pm2
```

## 3. Clone and configure the app

```bash
cd /var/www/studywithpathshala
git clone https://github.com/ajay7868/ai-study-book.git ai-study-book
cd ai-study-book
```

Create the backend env file from the production template (every key, placeholders only):

```bash
cp server/production.env.example server/.env
nano server/.env
```

At minimum set these (the API and `scripts/deploy-aws.sh` refuse placeholders for the auth, OTP/Twilio, and Razorpay keys):

```env
NODE_ENV=production
PORT=5000
CLIENT_URL=https://studypathshala.com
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

In MongoDB Atlas, allowlist the EC2 Elastic IP.

## 4. Build frontend and start backend

Build the Vite app:

```bash
cd /var/www/studywithpathshala/ai-study-book/client
npm ci
cp production.env.example .env.production   # set VITE_RAZORPAY_KEY_ID (public key)
npm run build:production
```

Start the API with PM2:

```bash
cd /var/www/studywithpathshala/ai-study-book/server
npm ci --omit=dev
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

Run the command printed by `pm2 startup`.

Check locally on the instance:

```bash
curl http://127.0.0.1:5000/api/health
```

## 5. Configure Nginx

Create the site config:

```bash
sudo nano /etc/nginx/sites-available/studywithpathshala
```

Use **[deploy/nginx-spa.example.conf](deploy/nginx-spa.example.conf)** as the source of truth, or the block below. Replace `server_name` and **`root`** with the real path to `client/dist` (must contain `index.html` from `npm run build`).

If Nginx logs **internal redirection cycle** to `/index.html`, `root` is wrong or the dist was never deployed — see comments in that file.

```nginx
server {
    listen 80;
    server_name studypathshala.com www.studypathshala.com;

    root /var/www/studywithpathshala/ai-study-book/client/dist;
    index index.html;
    client_max_body_size 50M;

    # Use ^~ for /uploads/ so cover .jpg URLs are not captured by the extension regex (which would 404 from dist).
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

Enable and reload:

```bash
sudo ln -s /etc/nginx/sites-available/studywithpathshala /etc/nginx/sites-enabled/studywithpathshala
sudo nginx -t
sudo systemctl reload nginx
```

## 6. Connect GoDaddy DNS

In GoDaddy DNS:

| Type | Name | Value |
| ---- | ---- | ----- |
| A | `@` | EC2 Elastic IP |
| A | `www` | EC2 Elastic IP |

Wait for DNS propagation, then verify:

```bash
dig studypathshala.com
curl http://studypathshala.com/api/health
```

## 7. Enable HTTPS

```bash
sudo certbot --nginx -d studypathshala.com -d www.studypathshala.com
sudo certbot renew --dry-run
```

Certbot will configure the HTTPS server blocks and redirects automatically.

## 8. Configure GitHub Actions deploy

The workflow at **[.github/workflows/deploy.yml](.github/workflows/deploy.yml)** deploys through SSH.

Add these repository secrets in GitHub:

```text
EC2_HOST=your_elastic_ip_or_domain
EC2_USER=ubuntu
EC2_SSH_KEY=<private key contents>
EC2_APP_DIR=/var/www/studywithpathshala/ai-study-book
VITE_API_URL=/api
VITE_RAZORPAY_KEY_ID=<public Razorpay key>
VITE_ADSENSE_CLIENT=<optional>
PROD_HEALTH_URL=https://studypathshala.com/api/health
```

On every push to `main` or `master`, GitHub Actions will:

1. SSH into EC2.
2. Pull the latest code.
3. Install client dependencies.
4. Build `client/dist`.
5. Install server production dependencies.
6. Restart `studywithpathshala-api` with PM2.
7. Check `/api/health`.

## 9. Smoke test

From your local machine:

```bash
API_BASE=https://studypathshala.com FRONTEND_URL=https://studypathshala.com ./scripts/smoke-check.sh
```

Then manually test:

- Register / login / OTP.
- Book list and book detail.
- Reader and PDF page load.
- Vendor/admin upload if applicable.
- Razorpay test checkout and verify.
- AI flow if Gemini is configured.

## 10. Useful operations

```bash
pm2 status
pm2 logs studywithpathshala-api
pm2 restart studywithpathshala-api --update-env
sudo nginx -t
sudo systemctl reload nginx
sudo tail -f /var/log/nginx/error.log
```

Rollback to a previous good commit:

```bash
cd /var/www/studywithpathshala/ai-study-book
git checkout <previous-good-commit>
cd client && npm ci && npm run build
cd ../server && npm ci --omit=dev && pm2 restart studywithpathshala-api
```

## Later upgrade path

When traffic grows, add these in order:

1. S3 for uploaded PDFs and covers.
2. CloudFront for frontend and static assets.
3. Larger EC2 or separate API/frontend hosts.
4. Docker and ECS only when deployment complexity justifies it.
