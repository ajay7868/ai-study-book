const path = require('path');

module.exports = {
  apps: [{
    name: 'studywithpathshala-api',
    script: 'server.js',
    instances: 'max',
    exec_mode: 'cluster',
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
