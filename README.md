# Gopal Karpooram Logistics & Order Desk

Full-stack field order management, regional pricing, outlet master directory, and order analytics platform for Gopal Karpooram.

## Project Structure

Server path on Hostinger VPS (`srv2242546`): `/var/www/gopalcamphor/Gopal-Camphor-Logistics`

```text
/var/www/gopalcamphor/Gopal-Camphor-Logistics
├── AGENTS.md
├── backend/                   # Express + TypeScript + Mongoose + WebSocket REST API
├── frontend/                  # TanStack Start + React + Vite + Nitro SSR app
├── ecosystem.config.cjs       # PM2 process configuration for production on Hostinger VPS
├── Gopal_Camphor_Pricing.csv  # Product & regional pricing dataset
└── .github/workflows/deploy.yml  # GitHub Actions CI/CD auto-deploy on pushes to master
```

*(See also [frontend/README.md](./frontend/README.md) for frontend scripts.)*

## MongoDB Setup (Localhost & VPS Authentication)

### 1. Create the `GopalAdmin` User (Before Enabling Auth)
<!-- mongosh -u GopalAdmin -p --authenticationDatabase admin -->
Open `mongosh` on your MongoDB server (`127.0.0.1:27017`) and create the `GopalAdmin` root admin user inside the `admin` database:

```sh
mongosh
```

```javascript
use admin

db.createUser({
  user: "GopalAdmin",
  pwd: "GopalVirexa2026",
  roles: [
    { role: "root", db: "admin" }
  ]
})
```

### 2. Enable MongoDB Authentication on Localhost

- **Windows** (`C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg`):
  Uncomment or add:
  ```yaml
  security:
    authorization: enabled
  ```
  Then restart the **MongoDB Server** service (`Restart-Service MongoDB` in Administrator PowerShell, or via `services.msc`).

- **Linux / Ubuntu** (`/etc/mongod.conf`):
  Uncomment or add:
  ```yaml
  security:
    authorization: enabled
  ```
  Then restart MongoDB (`sudo systemctl restart mongod`).

### 3. Connect with `mongosh` & Configure `backend/.env`

Log in using `-u GopalAdmin` with password `GopalVirexa2026`:

```sh
mongosh -u GopalAdmin -p --authenticationDatabase admin
```

Or connect directly to the `GopalCamphor` database:

```sh
mongosh "mongodb://GopalAdmin:GopalVirexa2026@127.0.0.1:27017/GopalCamphor?authSource=admin"
```

When MongoDB authentication (`security.authorization: enabled`) is turned on, connect from `backend/.env` using `authSource=admin`:

```env
MONGO_URI=mongodb://GopalAdmin:GopalVirexa2026@127.0.0.1:27017/GopalCamphor?authSource=admin
```

### Production Environment Configuration (`marketing.gopalcamphor.in`)

On Hostinger VPS (`/var/www/gopalcamphor/Gopal-Camphor-Logistics`), activate production variables (Option 2) in both `.env` files:

`backend/.env` (backend uses `MONGODB_URI` first when `NODE_ENV=production`):

```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb://GopalAdmin:GopalVirexa2026@127.0.0.1:27017/GopalCamphor?authSource=admin
JWT_SECRET=replace_with_strong_random_secret_in_production_min_32_chars
COOKIE_NAME=token
COOKIE_SECRET=replace_with_strong_cookie_secret_in_production
CLIENT_URL=https://marketing.gopalcamphor.in
CORS_ORIGINS=https://marketing.gopalcamphor.in,https://www.marketing.gopalcamphor.in,https://gopalcamphor.in,https://www.gopalcamphor.in
COOKIE_SAME_SITE=lax
COOKIE_SECURE=true
```

`frontend/.env`:

```env
NITRO_PRESET=node_server
VITE_APP_NAME="Gopal Karpooram Logistics"
VITE_WHATSAPP_TARGET_PHONE=919944943241
VITE_APP_ENV=production
VITE_PORT=3000
VITE_BACKEND_TARGET=https://marketing.gopalcamphor.in
VITE_API_URL=https://marketing.gopalcamphor.in/api
VITE_WS_URL=wss://marketing.gopalcamphor.in/ws
VITE_PUBLIC_APP_URL=https://marketing.gopalcamphor.in
```

*(Authenticated via `GopalAdmin` on the `admin` database (`authSource=admin`) targeting the `GopalCamphor` database.)*

## Environment Variables

Copy the example templates before starting:

```sh
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

> **Note:** Real `.env` and `.env.*` files are excluded in `.gitignore` so database passwords, `MONGO_URI`, and `JWT_SECRET` are never committed to GitHub. Only `.env.example` templates are tracked in Git.

## Local Development

### 1. Backend

```sh
cd backend
npm install
npm run dev
```

Optional seed scripts in `backend/`:

- `npm run seed:products`
- `npm run seed:locations`

### 2. Frontend

```sh
cd frontend
npm install
npm run dev
```

Frontend unit tests:

```sh
cd frontend
npm test
```

## Production Build & Hostinger VPS Deployment

### Manual Build & PM2 (Hostinger VPS)

```sh
cd /var/www/gopalcamphor/Gopal-Camphor-Logistics

cd backend
npm ci
npm run build

cd ../frontend
npm ci
NITRO_PRESET=node_server npm run build

cd ..
pm2 startOrReload ecosystem.config.cjs --env production --update-env
pm2 save
```

### Automated Deployment (`master` branch)

Pushing to `master` triggers `.github/workflows/deploy.yml`, which:

1. Typechecks and builds both `backend` and `frontend` (`NITRO_PRESET=node_server`).
2. Connects to the Hostinger VPS over SSH using GitHub repository secrets (`HOSTINGER_HOST`, `HOSTINGER_USER`, `HOSTINGER_SSH_KEY`, and optional `HOSTINGER_PORT` / `HOSTINGER_APP_DIR`, defaulting to `/var/www/gopalcamphor/Gopal-Camphor-Logistics`).
3. Preserves server-side `backend/.env` and `frontend/.env` files across `git reset --hard`, rebuilds, reloads PM2 via `ecosystem.config.cjs`, and checks `/health` and `/`.

### Nginx Reverse Proxy & SSL (`marketing.gopalcamphor.in`)

Use [`nginx/marketing.gopalcamphor.in.conf`](./nginx/marketing.gopalcamphor.in.conf) (note the required `.conf` extension for `include /etc/nginx/sites-enabled/*.conf;`):

```sh
sudo cp /var/www/gopalcamphor/Gopal-Camphor-Logistics/nginx/marketing.gopalcamphor.in.conf /etc/nginx/sites-available/marketing.conf
sudo ln -sf /etc/nginx/sites-available/marketing.conf /etc/nginx/sites-enabled/marketing.conf
sudo nginx -t
sudo systemctl restart nginx
sudo certbot --nginx -d marketing.gopalcamphor.in
```

