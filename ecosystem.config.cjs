/**
 * PM2 Process Ecosystem Configuration for Full-Stack Deployment on Hostinger VPS.
 * Runs the Express/WebSocket API backend and Nitro SSR frontend under Node.js.
 *
 * Prerequisites before starting with PM2:
 *   1. cd backend && npm ci && npm run build
 *   2. cd frontend && npm ci && NITRO_PRESET=node_server npm run build
 *   3. Configure production backend/.env and frontend/.env on the server
 *   4. Start / reload: pm2 startOrReload ecosystem.config.cjs --env production --update-env
 */
module.exports = {
  apps: [
    {
      name: "gopal-camphor-backend",
      cwd: "./backend",
      script: "dist/server.js",
      // Single instance preserves in-memory WebSocket order broadcasts and local upload disk coherence
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      merge_logs: true,
      time: true,
      error_file: "../logs/backend-error.log",
      out_file: "../logs/backend-out.log",
      env: {
        NODE_ENV: "development",
        PORT: Number(process.env.BACKEND_PORT || 5001),
      },
      env_production: {
        NODE_ENV: "production",
        PORT: Number(process.env.BACKEND_PORT || 5000),
      },
    },
    {
      name: "gopal-camphor-frontend",
      cwd: "./frontend",
      // Built with NITRO_PRESET=node_server so Nitro emits a standalone Node HTTP server
      script: ".output/server/index.mjs",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      merge_logs: true,
      time: true,
      error_file: "../logs/frontend-error.log",
      out_file: "../logs/frontend-out.log",
      env: {
        NODE_ENV: "development",
        PORT: Number(process.env.FRONTEND_PORT || 3000),
        NITRO_PORT: Number(process.env.FRONTEND_PORT || 3000),
        NITRO_HOST: "0.0.0.0",
      },
      env_production: {
        NODE_ENV: "production",
        PORT: Number(process.env.FRONTEND_PORT || 3000),
        NITRO_PORT: Number(process.env.FRONTEND_PORT || 3000),
        NITRO_HOST: "0.0.0.0",
      },
    },
  ],
};

