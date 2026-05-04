# StudyWithPathShala - AWS Deployment Guide

## Architecture Overview

```
                    ┌─────────────────────────────────────────────┐
                    │              AWS Cloud                       │
                    │                                             │
  Users ──→ [GoDaddy DNS] ──→ www ──→ [CloudFront CDN]          │
                    │                      │                      │
                    │                 [S3 Bucket]                 │
                    │                 (React App)                 │
                    │                                             │
            api ──→ [EC2 + Nginx + SSL]                          │
                    │  (Node.js API via PM2)                      │
                    │         │                                   │
                    │    ┌────┴────┐                              │
                    │    │         │                              │
                    │ [MongoDB] [Local Storage]                   │
                    │  (Atlas)  (PDFs/Covers)                     │
                    └─────────────────────────────────────────────┘

  GitHub ──→ [GitHub Actions CI/CD] ──→ Auto-deploy to AWS
```

---

## AWS Services Used

| Service | Purpose | Estimated Cost |
|---------|---------|---------------|
| **EC2** (t3.small) | Node.js backend server | ~$15/month |
| **S3** (Bucket 1) | React frontend hosting | ~$1/month |
| **S3** (Bucket 2) | PDF & cover image storage | ~$2/month |
| **CloudFront** | CDN for frontend + caching | ~$1/month |
| **GoDaddy** | DNS (your existing domain) | Already paid |
| **MongoDB Atlas** (Free/M10) | Database | Free tier or ~$57/month |
| **ACM** | Free SSL certificates (for CloudFront) | Free |
| **Certbot** | Free SSL for EC2 (Let's Encrypt) | Free |
| **IAM** | Access management | Free |
| **Total (Free Tier)** | | **~$19/month** |
| **Total (Production)** | | **~$75/month** |

---

## Step 1: Prerequisites

### 1.1 AWS Account
- Create AWS account at https://aws.amazon.com
- Set up IAM user with programmatic access
- Install AWS CLI: `brew install awscli` (Mac) or `pip install awscli`
- Configure: `aws configure` (enter Access Key, Secret Key, region: ap-south-1)

### 1.2 GitHub Repository
```bash
cd /path/to/ai-study-book          # repo root (client/ and server/ here)
git add .
git commit -m "Initial commit - StudyWithPathShala platform"
git remote add origin https://github.com/ajay7868/ai-study-book.git
git push -u origin main
```
If the app is still under `bookreader-platform/`, run `bash bookreader-platform/scripts/move-to-repo-root.sh` once, then commit.

### 1.3 MongoDB Atlas
1. Go to https://www.mongodb.com/atlas
2. Create free cluster (M0) or production cluster (M10)
3. Select region: Mumbai (ap-south-1)
4. Create database user
5. Whitelist IP: `0.0.0.0/0` (or specific EC2 IP for production)
6. Get connection string: `mongodb+srv://user:pass@cluster.xxxxx.mongodb.net/bookreader`

### 1.4 Domain (GoDaddy)
Your domain is on GoDaddy. You do NOT need to transfer it. We'll point GoDaddy DNS records to AWS services.

**Before starting:** Go to GoDaddy → My Products → Your domain → DNS Management. Keep this tab open — you'll add records here in Step 5.

---

## Step 2: S3 Setup (Frontend + File Storage)

### 2.1 Frontend Bucket
```bash
# Create bucket for React app
aws s3 mb s3://studywithpathshala-frontend --region ap-south-1

# Enable static website hosting
aws s3 website s3://studywithpathshala-frontend \
  --index-document index.html \
  --error-document index.html

# Set bucket policy for public read
aws s3api put-bucket-policy --bucket studywithpathshala-frontend --policy '{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "PublicReadGetObject",
    "Effect": "Allow",
    "Principal": "*",
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::studywithpathshala-frontend/*"
  }]
}'
```

### 2.2 File Storage Bucket (PDFs & Covers)
```bash
# Create private bucket for uploads
aws s3 mb s3://studywithpathshala-uploads --region ap-south-1

# Block public access (files served through backend only)
aws s3api put-public-access-block \
  --bucket studywithpathshala-uploads \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

---

## Step 3: EC2 Setup (Backend Server)

### 3.1 Launch Instance
```bash
# Launch EC2 instance
aws ec2 run-instances \
  --image-id ami-0f5ee92e2d63afc18 \
  --instance-type t3.small \
  --key-name studywithpathshala-key \
  --security-group-ids sg-xxxxxxxx \
  --region ap-south-1 \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=studywithpathshala-api}]'
```

### 3.2 Security Group Rules
```bash
# Create security group
aws ec2 create-security-group \
  --group-name studywithpathshala-sg \
  --description "StudyWithPathShala API Server"

# Allow SSH (port 22)
aws ec2 authorize-security-group-ingress \
  --group-name studywithpathshala-sg \
  --protocol tcp --port 22 --cidr YOUR_IP/32

# Allow HTTP (port 80)
aws ec2 authorize-security-group-ingress \
  --group-name studywithpathshala-sg \
  --protocol tcp --port 80 --cidr 0.0.0.0/0

# Allow HTTPS (port 443)
aws ec2 authorize-security-group-ingress \
  --group-name studywithpathshala-sg \
  --protocol tcp --port 443 --cidr 0.0.0.0/0

# Allow Node.js (port 5000)
aws ec2 authorize-security-group-ingress \
  --group-name studywithpathshala-sg \
  --protocol tcp --port 5000 --cidr 0.0.0.0/0
```

### 3.3 Server Setup Script
SSH into EC2 and run:
```bash
#!/bin/bash
# server-setup.sh - Run this on the EC2 instance

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install build tools (needed for canvas/pdfjs)
sudo apt install -y build-essential libcairo2-dev libjpeg-dev libpango1.0-dev libgif-dev librsvg2-dev

# Install PM2 (process manager)
sudo npm install -g pm2

# Install Nginx (reverse proxy)
sudo apt install -y nginx

# Install Certbot (SSL)
sudo apt install -y certbot python3-certbot-nginx

# Create app directory
sudo mkdir -p /var/www/studywithpathshala
sudo chown $USER:$USER /var/www/studywithpathshala

# Create uploads directory
mkdir -p /var/www/studywithpathshala/uploads/{books,covers,renders}
```

### 3.4 Nginx Configuration
```bash
sudo nano /etc/nginx/sites-available/studywithpathshala
```

```nginx
server {
    listen 80;
    server_name api.studywithpathshala.com;

    # Max upload size (50MB for PDFs)
    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/studywithpathshala /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Get SSL certificate
sudo certbot --nginx -d api.studywithpathshala.com
```

### 3.5 PM2 Process Configuration
Create `ecosystem.config.js` in the server directory:
```javascript
module.exports = {
  apps: [{
    name: 'studywithpathshala-api',
    script: 'server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 5000,
    },
    env_file: '.env',
    max_memory_restart: '500M',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    error_file: '/var/log/pm2/studywithpathshala-error.log',
    out_file: '/var/log/pm2/studywithpathshala-out.log',
  }],
};
```

```bash
# Start with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # Auto-start on reboot
```

---

## Step 4: CloudFront CDN (Frontend)

### 4.1 Create Distribution
```bash
aws cloudfront create-distribution \
  --origin-domain-name studywithpathshala-frontend.s3-website.ap-south-1.amazonaws.com \
  --default-root-object index.html
```

### 4.2 Custom Error Pages (for SPA routing)
In CloudFront console:
- Error Pages → Create Custom Error Response
- HTTP Error Code: **403** → Response Page Path: `/index.html` → Response Code: **200**
- HTTP Error Code: **404** → Response Page Path: `/index.html` → Response Code: **200**

### 4.3 SSL Certificate (ACM)
1. Go to **AWS ACM** (Certificate Manager) in **us-east-1 region** (required for CloudFront)
2. Click **"Request a certificate"** → Public certificate
3. Add domain names:
   - `studywithpathshala.com`
   - `*.studywithpathshala.com`
4. Select **DNS validation**
5. ACM gives you CNAME records to prove ownership. **Add these in GoDaddy** (see Step 5)
6. Wait for validation (5-30 minutes after adding DNS records)
7. Once validated, attach certificate to your CloudFront distribution:
   - CloudFront → Distribution → Edit → Custom SSL Certificate → Select your ACM cert

---

## Step 5: GoDaddy DNS Configuration

### 5.1 Allocate Elastic IP for EC2
```bash
# Allocate a static IP so it doesn't change on reboot
aws ec2 allocate-address --domain vpc --region ap-south-1

# Associate with your EC2 instance
aws ec2 associate-address \
  --instance-id i-0xxxxxxxxxx \
  --allocation-id eipalloc-0xxxxxxxxxx
```
Note down your **Elastic IP** (e.g., `13.233.xx.xx`).

Note down your **CloudFront domain** (e.g., `d1234abcd.cloudfront.net`) from Step 4.

### 5.2 Add DNS Records in GoDaddy

Login to **GoDaddy** → My Products → Your Domain → **DNS Management**

Delete any existing A records pointing to GoDaddy parking, then add:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| **A** | `@` | `13.233.xx.xx` (Your EC2 Elastic IP) | 600 |
| **CNAME** | `www` | `d1234abcd.cloudfront.net` (Your CloudFront URL) | 600 |
| **CNAME** | `api` | `ec2-xx-xx-xx-xx.ap-south-1.compute.amazonaws.com` (Your EC2 DNS) | 600 |

### 5.3 Add ACM SSL Validation Record
From Step 4.3, ACM gave you a CNAME record like:

| Type | Name | Value |
|------|------|-------|
| **CNAME** | `_a1b2c3.studywithpathshala.com` | `_x9y8z7.acm-validations.aws.` |

**In GoDaddy:** Add this CNAME record. Remove `.studywithpathshala.com` from the Name field since GoDaddy appends it automatically.

So if ACM says the name is `_a1b2c3.studywithpathshala.com`, enter just `_a1b2c3` as the Name in GoDaddy.

### 5.4 EC2 SSL (for api subdomain)
The `api.studywithpathshala.com` subdomain uses Nginx + Certbot on EC2 (not CloudFront).
SSH into EC2 and run:
```bash
sudo certbot --nginx -d api.studywithpathshala.com
```
Certbot auto-configures Nginx with SSL and sets up auto-renewal.

### 5.5 Verify DNS Propagation
```bash
# Check if records are live (may take 5-60 minutes)
dig studywithpathshala.com
dig www.studywithpathshala.com
dig api.studywithpathshala.com

# Or use online: https://dnschecker.org
```

### 5.6 URL Routing Summary
```
studywithpathshala.com       → Elastic IP → EC2 → Nginx redirects to www
www.studywithpathshala.com   → CloudFront → S3 (React app)
api.studywithpathshala.com   → EC2 → Nginx → Node.js (port 5000)
```

### 5.7 Add Nginx Redirect (root domain → www)
Update Nginx config on EC2 to add a redirect for the root domain:
```bash
sudo nano /etc/nginx/sites-available/studywithpathshala
```
Add this server block **above** the existing one:
```nginx
# Redirect root domain to www (where CloudFront serves the React app)
server {
    listen 80;
    server_name studywithpathshala.com;
    return 301 https://www.studywithpathshala.com$request_uri;
}
```
```bash
sudo nginx -t && sudo systemctl restart nginx
sudo certbot --nginx -d studywithpathshala.com -d api.studywithpathshala.com
```

---

### Alternative: Move Nameservers to Route 53 (Optional, for later)
If you want root domain (`studywithpathshala.com`) to point directly to CloudFront (ALIAS record), you'll need Route 53:

1. Create Hosted Zone in Route 53 for `studywithpathshala.com`
2. Note the 4 nameservers AWS gives you
3. In GoDaddy → DNS → Nameservers → **"I'll use my own nameservers"**
4. Enter the 4 AWS nameservers
5. **Warning:** Takes 24-48 hours to propagate. Site may be down during transfer.

Only do this when you're ready for production scale. The GoDaddy CNAME approach works fine for launch.

---

## Step 6: GitHub Actions CI/CD (Automated Deployment)

### 6.1 GitHub Secrets
Go to GitHub repo → Settings → Secrets → Add:

```
AWS_ACCESS_KEY_ID          = AKIA...
AWS_SECRET_ACCESS_KEY      = ...
AWS_REGION                 = ap-south-1
S3_BUCKET_FRONTEND         = studywithpathshala-frontend
CLOUDFRONT_DISTRIBUTION_ID = E1234567890
EC2_HOST                   = ec2-xx-xx-xx-xx.ap-south-1.compute.amazonaws.com
EC2_USER                   = ubuntu
EC2_SSH_KEY                = (paste entire .pem file content)
VITE_API_URL               = https://api.studywithpathshala.com/api
VITE_RAZORPAY_KEY_ID       = rzp_live_...
```

### 6.2 CI/CD Workflow

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy StudyWithPathShala

on:
  push:
    branches: [main]

jobs:
  # ============================================
  # JOB 1: Build & Deploy Frontend to S3
  # ============================================
  deploy-frontend:
    name: Deploy Frontend
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ./client

    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: client/package-lock.json

      - name: Install dependencies
        run: npm ci

      - name: Create .env
        run: |
          echo "VITE_API_URL=${{ secrets.VITE_API_URL }}" > .env
          echo "VITE_RAZORPAY_KEY_ID=${{ secrets.VITE_RAZORPAY_KEY_ID }}" >> .env
          echo "VITE_ADSENSE_CLIENT=${{ secrets.VITE_ADSENSE_CLIENT }}" >> .env

      - name: Build
        run: npm run build

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ secrets.AWS_REGION }}

      - name: Deploy to S3
        run: |
          aws s3 sync dist/ s3://${{ secrets.S3_BUCKET_FRONTEND }} \
            --delete \
            --cache-control "public, max-age=31536000" \
            --exclude "index.html" \
            --exclude "*.json"

          # Upload index.html with no-cache
          aws s3 cp dist/index.html s3://${{ secrets.S3_BUCKET_FRONTEND }}/index.html \
            --cache-control "no-cache, no-store, must-revalidate"

      - name: Invalidate CloudFront cache
        run: |
          aws cloudfront create-invalidation \
            --distribution-id ${{ secrets.CLOUDFRONT_DISTRIBUTION_ID }} \
            --paths "/*"

  # ============================================
  # JOB 2: Deploy Backend to EC2
  # ============================================
  deploy-backend:
    name: Deploy Backend
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Deploy to EC2 via SSH
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.EC2_HOST }}
          username: ${{ secrets.EC2_USER }}
          key: ${{ secrets.EC2_SSH_KEY }}
          script: |
            cd /var/www/studywithpathshala

            # Pull latest code
            git pull origin main

            # Install backend dependencies
            cd server
            npm ci --production

            # Run database migrations/seeds if needed
            npm run seed:badges 2>/dev/null || true

            # Restart PM2
            pm2 restart studywithpathshala-api || pm2 start ecosystem.config.js

            echo "Backend deployed successfully!"

  # ============================================
  # JOB 3: Post-deploy health check
  # ============================================
  health-check:
    name: Health Check
    runs-on: ubuntu-latest
    needs: [deploy-frontend, deploy-backend]

    steps:
      - name: Check API health
        run: |
          sleep 10
          STATUS=$(curl -s -o /dev/null -w "%{http_code}" https://api.studywithpathshala.com/api/health)
          if [ "$STATUS" != "200" ]; then
            echo "API health check failed with status $STATUS"
            exit 1
          fi
          echo "API is healthy (HTTP $STATUS)"

      - name: Check frontend
        run: |
          STATUS=$(curl -s -o /dev/null -w "%{http_code}" https://studywithpathshala.com)
          if [ "$STATUS" != "200" ]; then
            echo "Frontend check failed with status $STATUS"
            exit 1
          fi
          echo "Frontend is live (HTTP $STATUS)"
```

### 6.3 Branch Protection
In GitHub repo → Settings → Branches → Add rule:
- Branch: `main`
- Require pull request reviews
- Require status checks to pass

---

## Step 7: Production Environment Variables

Create `.env` on EC2 server at `/var/www/studywithpathshala/server/.env`:

```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@cluster.xxxxx.mongodb.net/bookreader
CLIENT_URL=https://studywithpathshala.com

JWT_SECRET=<generate-with: openssl rand -hex 64>
JWT_EXPIRES_IN=7d

TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+91...

RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=...

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@studywithpathshala.com
SMTP_PASS=app-specific-password
SMTP_FROM=StudyWithPathShala <noreply@studywithpathshala.com>

UPLOAD_DIR=/var/www/studywithpathshala/server/uploads
```

---

## Step 8: First Deployment (Manual)

```bash
# On EC2 instance:

# Clone repo
cd /var/www/studywithpathshala
git clone https://github.com/YOUR_USERNAME/studywithpathshala.git .

# Setup backend
cd server
npm ci --production
cp .env.example .env  # Edit with production values
npm run seed:all

# Start with PM2
pm2 start ecosystem.config.js
pm2 save

# On local machine:

# Build frontend
cd client
echo "VITE_API_URL=https://api.studywithpathshala.com/api" > .env
npm run build

# Upload to S3
aws s3 sync dist/ s3://studywithpathshala-frontend --delete
```

After this, all future deployments are automated via `git push origin main`.

---

## Deployment Flow

```
Developer pushes to main
         │
         ▼
GitHub Actions triggers
         │
    ┌────┴────┐
    ▼         ▼
 Frontend   Backend
    │         │
    ▼         ▼
 npm build   SSH to EC2
    │         │
    ▼         ▼
 S3 sync    git pull
    │        npm ci
    ▼        pm2 restart
 CloudFront    │
 invalidate    ▼
    │       API running
    ▼         │
 CDN updated  │
    │         │
    └────┬────┘
         ▼
   Health Check
   (API + Frontend)
         │
         ▼
      ✓ Live!
```

---

## Monitoring & Maintenance

### PM2 Monitoring
```bash
pm2 status                    # Check process status
pm2 logs                      # View real-time logs
pm2 monit                     # CPU/Memory dashboard
pm2 restart all               # Restart all processes
```

### AWS CloudWatch (Optional)
- Set up alarms for EC2 CPU > 80%
- Monitor S3 storage usage
- CloudFront cache hit ratio

### Database Backup
```bash
# MongoDB Atlas has automated backups on M10+
# For manual backup:
mongodump --uri "mongodb+srv://..." --out /backup/$(date +%Y%m%d)
```

### Log Rotation
```bash
# PM2 handles log rotation
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

---

## Cost Optimization Tips

1. **Start with EC2 t3.micro** (free tier eligible) and upgrade when needed
2. **MongoDB Atlas M0** is free forever (512MB, sufficient for initial launch)
3. **S3 + CloudFront** costs are minimal for static sites (~$2/month)
4. **Use Reserved Instances** — Save 30-60% on EC2 after 3 months of consistent usage
5. **Enable S3 Intelligent Tiering** — Automatically moves infrequently accessed PDFs to cheaper storage
6. **Set CloudFront cache TTL** — Reduce origin requests with longer cache (assets: 1 year, index.html: 0)

---

## Scaling Path

| Stage | Users | Infrastructure |
|-------|-------|---------------|
| Launch | 0-1K | 1x t3.small, Atlas M0, S3 |
| Growth | 1K-10K | 1x t3.medium, Atlas M10, S3 |
| Scale | 10K-50K | 2x t3.large + ALB, Atlas M30, S3 + CloudFront |
| Enterprise | 50K+ | ECS/EKS cluster, Atlas M50+, ElastiCache, multiple regions |

---

## Quick Reference Commands

```bash
# Deploy frontend manually
cd client && npm run build && aws s3 sync dist/ s3://studywithpathshala-frontend --delete

# Deploy backend manually
ssh ubuntu@EC2_IP "cd /var/www/studywithpathshala && git pull && cd server && npm ci --production && pm2 restart all"

# View logs
ssh ubuntu@EC2_IP "pm2 logs studywithpathshala-api --lines 100"

# Check disk space
ssh ubuntu@EC2_IP "df -h && du -sh /var/www/studywithpathshala/server/uploads/*"

# Invalidate CDN
aws cloudfront create-invalidation --distribution-id EXXXXX --paths "/*"

# Generate JWT secret
openssl rand -hex 64
```
