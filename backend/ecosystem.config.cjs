module.exports = {
  apps: [
    {
      name: 'cockpit-backend',
      script: 'dist/index.js',
      cwd: '/home/dnalang/cockpit-platform/backend',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'development',
        PORT: 3001,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: '/home/dnalang/cockpit-platform/backend/logs/error.log',
      out_file: '/home/dnalang/cockpit-platform/backend/logs/out.log',
      merge_logs: true,
    },
  ],
};
