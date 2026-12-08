const path = require('path');

// PM2 reads this file in its own process, so load server/.env for PM2_INSTANCES.
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

// PM2_INSTANCES: number of API processes (default 1, or "max" for one per CPU).
// More than 1 requires REDIS_URL (shared rate limits) and STORAGE_PROVIDER=s3
// (books and covers readable from every process); the server warns at startup otherwise.
const rawInstances = String(process.env.PM2_INSTANCES || '1').trim().toLowerCase();
const instances = rawInstances === 'max' ? 'max' : Math.max(1, parseInt(rawInstances, 10) || 1);
const clustered = instances === 'max' || instances > 1;

module.exports = {
  apps: [{
    name: 'studywithpathshala-api',
    script: 'server.js',
    instances,
    exec_mode: clustered ? 'cluster' : 'fork',
    env_file: '.env',
    env: {
      NODE_ENV: 'production',
      PORT: 5000,
    },
    env_staging: {
      NODE_ENV: 'production',
      PORT: 5000,
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 5000,
    },
    max_memory_restart: '500M',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    // App-local paths so non-root PM2 does not need /var/log/pm2
    error_file: path.join(__dirname, 'logs', 'pm2-error.log'),
    out_file: path.join(__dirname, 'logs', 'pm2-out.log'),
    merge_logs: true,
    autorestart: true,
    watch: false,
    max_restarts: 10,
    restart_delay: 5000,
  }],
};
