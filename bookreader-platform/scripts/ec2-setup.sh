#!/bin/bash
# ==============================================
# StudyWithPathShala - EC2 Server Setup Script
# Run this once on a fresh Ubuntu 22.04 EC2 instance
# Usage: chmod +x ec2-setup.sh && ./ec2-setup.sh
# ==============================================

set -e

echo "========================================="
echo "  StudyWithPathShala - Server Setup"
echo "========================================="

# Update system
echo "[1/8] Updating system..."
sudo apt update && sudo apt upgrade -y

# Install Node.js 20 LTS
echo "[2/8] Installing Node.js 20..."
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
echo "Node.js $(node -v) installed"

# Install build tools for canvas/pdfjs
echo "[3/8] Installing build tools..."
sudo apt install -y build-essential libcairo2-dev libjpeg-dev libpango1.0-dev libgif-dev librsvg2-dev git

# Install PM2
echo "[4/8] Installing PM2..."
sudo npm install -g pm2

# Install Nginx
echo "[5/8] Installing Nginx..."
sudo apt install -y nginx

# Install Certbot for SSL
echo "[6/8] Installing Certbot..."
sudo apt install -y certbot python3-certbot-nginx

# Create app directory
echo "[7/8] Setting up directories..."
sudo mkdir -p /var/www/studywithpathshala
sudo chown $USER:$USER /var/www/studywithpathshala
mkdir -p /var/www/studywithpathshala/server/uploads/{books,covers,renders}
sudo mkdir -p /var/log/pm2
sudo chown $USER:$USER /var/log/pm2

# Configure Nginx
echo "[8/8] Configuring Nginx..."
sudo tee /etc/nginx/sites-available/studywithpathshala > /dev/null <<'NGINX'
# Redirect root domain to www (CloudFront serves React app there)
server {
    listen 80;
    server_name studywithpathshala.com;
    return 301 https://www.studywithpathshala.com$request_uri;
}

# API server
server {
    listen 80;
    server_name api.studywithpathshala.com;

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
        proxy_read_timeout 120s;
    }
}
NGINX

sudo ln -sf /etc/nginx/sites-available/studywithpathshala /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl restart nginx

echo ""
echo "========================================="
echo "  Setup Complete!"
echo "========================================="
echo ""
echo "Next steps:"
echo "  1. Clone your repo:"
echo "     cd /var/www/studywithpathshala"
echo "     git clone https://github.com/YOUR_USER/studywithpathshala.git ."
echo ""
echo "  2. Setup backend:"
echo "     cd server"
echo "     npm ci --production"
echo "     nano .env  (add production env vars)"
echo "     npm run seed:all"
echo ""
echo "  3. Start with PM2:"
echo "     pm2 start ecosystem.config.js"
echo "     pm2 save && pm2 startup"
echo ""
echo "  4. Get SSL certificate:"
echo "     sudo certbot --nginx -d api.studywithpathshala.com"
echo ""
