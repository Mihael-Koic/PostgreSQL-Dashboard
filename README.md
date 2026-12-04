<p align="center">
  <img width="1200" alt="PostgreSQL Manager dashboard" src="https://github.com/user-attachments/assets/dc21dea0-39b8-4bf4-970f-3e14b9b22d29" />
</p>

<h1 align="center">PostgreSQL Manager</h1>

<p align="center">
  A self-hosted, open-source dashboard for managing your PostgreSQL server.
  Run it on your own machine or infrastructure and connect it to the database you choose.
</p>

<p align="center">
  <a href="https://github.com/Mihael-Koic/PostgreSQL-Dashboard/blob/main/LICENSE">MIT License</a>
  ·
  <a href="https://github.com/Mihael-Koic/PostgreSQL-Dashboard/issues">Report a bug or request a feature</a>
</p>

## What it does

- **Dashboard** — server metrics, connections, storage, database counts and largest tables.
- **Database management** — list, create and drop databases.
- **Table Editor** — browse tables, edit/insert/delete rows, export CSV, and manage columns, indexes and constraints.
- **Row-level security** — enable RLS and Force RLS, and create, edit and delete PostgreSQL policies.
- **SQL Editor** — run SQL, review query history and export results.
- **Users & Roles** — manage PostgreSQL roles and their login privileges.
- **Application Authentication** — provision a separate SQL-backed user schema and expose register, login, profile and logout endpoints for your apps.
- **Security overview** — inspect SSL/TLS, role information, RLS status, `pg_hba.conf` rules and extensions.
- **Backups** — create and download `pg_dump` backups, and restore into a new database.
- **API** — authenticated route handlers with examples in the built-in API documentation at `/api-docs`.
- **Appearance** — choose a light or dark theme, accent color and interface language.

The application connects directly to PostgreSQL. Database credentials are entered at login and held in an encrypted, HTTP-only session cookie; this project does not require a hosted backend service.

## Requirements

- **Node.js 20.9 or later**
- **PostgreSQL** reachable from the machine running this application
- `pg_dump` and `psql` for backup and restore features (optional for other features)
- Git, to clone the repository

## Quick start

### 1. Get the code

```bash
git clone https://github.com/Mihael-Koic/PostgreSQL-Dashboard.git
cd PostgreSQL-Dashboard
```

You can also use GitHub's **Code → Download ZIP** option.

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure the application

Copy the example file and edit `.env.local`:

```bash
cp .env.example .env.local
```

At minimum, choose a strong session secret before using the app beyond local development:

```env
AUTH_SECRET=replace_with_a_long_random_secret
```

Generate a secret with Node.js:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Optional configuration:

```env
# These values prefill the login form; the submitted credentials open the PostgreSQL session.
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGDATABASE=postgres

# Optional fallback for the session encryption key. Prefer AUTH_SECRET above.
# PGPASSWORD=

# Backup location; defaults to ./backups
BACKUP_DIR=/absolute/path/to/backups

# Set these if PostgreSQL client tools are not on PATH
PG_DUMP_PATH=/path/to/pg_dump
PSQL_PATH=/path/to/psql

# Restrict browser API access to your frontend's origin when needed
CORS_ORIGIN=https://your-app.example.com

# Optional application-user Auth API; use a restricted PostgreSQL role
AUTH_DATABASE_URL=postgresql://pgm_auth_api:your-password@localhost:5432/postgres
AUTH_ALLOW_SIGNUPS=false
```

`AUTH_SECRET` must be set to a unique, random value in production. Do not rely on the development fallback. Never commit `.env.local` or real credentials; `.env.local` is ignored by Git, while `.env.example` is safe to share.

### Application Authentication API

The Authentication page generates an idempotent SQL schema in `pgm_auth` and exposes an API for **application users**. It is separate from `/api/auth/login`, which authenticates the PostgreSQL administrator used by the dashboard.

1. Sign in to the dashboard and apply the reviewed Auth SQL to the target database.
2. Create a restricted PostgreSQL login role and grant it access to the `pgm_auth` schema. The Authentication page includes a grants snippet.
3. Set `AUTH_DATABASE_URL` to that role's connection string and set `AUTH_SECRET` to a unique random value of at least 32 characters on the application server.
4. Keep `AUTH_ALLOW_SIGNUPS=false` until you are ready to accept new accounts. Set it to `true` to enable registration, then restart the app.
5. Restrict `CORS_ORIGIN` to your browser app's exact origin and serve the API over HTTPS. Configure the trusted reverse proxy to overwrite `X-Forwarded-For` and `X-Real-IP`; the Auth API uses these headers for per-IP rate limits.

Available routes are `POST /api/identity/register`, `POST /api/identity/login`, `GET /api/identity/me`, and `POST /api/identity/logout`. Passwords are hashed with scrypt; API tokens are random, expire after 12 hours, and only their hashes are stored in PostgreSQL. Do not store browser bearer tokens in `localStorage`; proxy them through your app server and use an HTTP-only, Secure cookie.

After setup, the dashboard's Authentication page provides a searchable, paginated user directory with account creation, profile updates, enable/disable controls, password changes, session revocation, and deletion. Administrative actions require an authenticated dashboard session; demo mode uses isolated sample users.

Password-reset email and external OIDC providers are not configured in this version. The Auth service requires its own `AUTH_DATABASE_URL`; it does not reuse the dashboard administrator's cookie or database password.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with the PostgreSQL host, port, database, role and password you want the dashboard to use. If port 3000 is already in use:

```bash
npm run dev -- --port 3001
```

The PostgreSQL server must be reachable **from the application host**. Use a PostgreSQL role with only the permissions you need; some administrative screens require elevated privileges.

To explore the app without a PostgreSQL server, choose **Try interactive demo** on the login screen. Demo changes affect only isolated sample data, SQL mutations are disabled, and the sample data is cleared when you exit the demo.

### 5. Build and run for production

Set a production `AUTH_SECRET`, configure HTTPS at your reverse proxy, then run:

```bash
npm run build
npm start
```

## Run and host with Docker

Docker Compose builds the production dashboard image and keeps backup files in a named volume. PostgreSQL is not bundled into the dashboard container: connect it to an existing database that is reachable from Docker.

### 1. Prepare Docker settings

Install Docker Engine or Docker Desktop with the Compose plugin, then copy the Docker environment template:

```bash
cp docker.env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item docker.env.example .env
```

Edit `.env`. Set a unique `AUTH_SECRET` and your PostgreSQL connection details. Generate the secret with Node.js:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

The database host depends on where PostgreSQL runs:

- **Installed on the Docker host:** use `PGHOST=host.docker.internal`. The Compose file provides this host name on Linux as well as Docker Desktop.
- **Another container:** use its Docker network service name, and attach the dashboard to the same Docker network. `localhost` inside the dashboard container refers to that container, not another container.
- **Remote server:** use its DNS name or address and make sure network rules permit a secure connection from the Docker host. Set `PGSSLMODE=require` when the server requires TLS.

The sample uses `PGHOST=host.docker.internal`, `PGDATABASE=postgres`, and `PGUSER=postgres`; adjust them to match your server. These values only prefill the dashboard login form. Enter the matching database password on the login screen.

### 2. Build and start the dashboard

From the repository root, run:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f dashboard
```

Open [http://localhost:3000](http://localhost:3000) and sign in. The dashboard is bound to `127.0.0.1` on the host, so it is not directly exposed to the public network. If port `3000` is already in use, change `DASHBOARD_PORT` in `.env` and use that port in the URL.

### 3. Host it on a server

Clone the repository on a Linux server, configure its `.env` with a strong `AUTH_SECRET` and reachable PostgreSQL settings, then run the same `docker compose up -d --build` command. Put a reverse proxy with HTTPS or a protected Cloudflare Tunnel in front of the dashboard. Keep PostgreSQL private; do not publish port `5432` to the internet.

If your reverse proxy runs in another Docker container, connect both containers to a shared Docker network and proxy to `http://dashboard:3000`. Protect the dashboard with an access-control layer such as a VPN or Cloudflare Access in addition to the dashboard login.

### 4. Update and keep data

To update the dashboard after pulling new source:

```bash
git pull
docker compose up -d --build
```

Dashboard backup files are stored in the `manager_backups` Docker volume and remain when containers are recreated. `docker compose down` stops the app without removing the volume. Do not use `docker compose down -v` unless you deliberately want to delete that backup volume. The PostgreSQL database itself is managed separately and is not stored in the dashboard container.

The Docker image includes PostgreSQL 18 client tools (`pg_dump` and `psql`) for the backup and restore features. When connecting to a different PostgreSQL major version, check the Backups page for client compatibility.

## PostgreSQL client tools

The Backups page checks whether `pg_dump` and `psql` are available.

- **macOS (Homebrew):** `brew install libpq`. If the binaries are not on `PATH`, set `PG_DUMP_PATH` and `PSQL_PATH` in `.env.local`. Common paths are `/opt/homebrew/opt/libpq/bin/` on Apple Silicon and `/usr/local/opt/libpq/bin/` on Intel Macs.
- **Debian/Ubuntu:** install the client tools with `sudo apt install postgresql-client`.
- **Windows:** install PostgreSQL command-line tools and add their `bin` directory to `PATH`, or set both binary path variables.

Use client tools compatible with the PostgreSQL server version where possible.

## Security

This is a powerful database administration tool. It can execute arbitrary SQL and perform operations using the privileges of the PostgreSQL role supplied at login.

- Keep the dashboard on a trusted network. Do not expose it directly to the public internet.
- Use HTTPS/TLS through a properly configured reverse proxy for remote access.
- Set a unique, long `AUTH_SECRET` in every production deployment.
- Prefer a dedicated PostgreSQL role with limited privileges over the `postgres` superuser.
- Treat API bearer tokens as passwords. Use secure storage for application integrations.
- CORS is not authentication; keep authentication enabled and restrict `CORS_ORIGIN` for browser-based integrations.
- Backups are plain SQL files and may contain sensitive data. Protect and regularly clean the backup directory.
- Enabling RLS without suitable policies can deny access to rows. Review policies before enabling RLS or Force RLS.

## Development

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Contributions are welcome. For larger changes, open an issue first to discuss the approach. For bug reports, include the affected page, steps to reproduce, expected behavior and relevant sanitized logs. Never include passwords, API tokens, connection strings or database contents.

## Project structure

```text
src/
├── app/
│   ├── api/                 # Authenticated API route handlers
│   │   └── table-admin/     # RLS, policy and table-structure operations
│   │   └── identity/        # Application-user Auth API
│   ├── authentication/      # Auth SQL setup and application integration
│   ├── table-editor/        # Table and row editor
│   ├── sql-editor/          # SQL editor and query history
│   ├── databases/           # Database management
│   ├── users/               # PostgreSQL roles
│   ├── security/            # Security overview
│   ├── backups/             # Backup and restore interface
│   ├── settings/            # Runtime and environment settings
│   └── api-docs/            # API reference and integration examples
├── components/              # Shared application shell and UI panels
└── lib/                     # Database, session, backup and utility code
```

## License

This project is distributed under the [MIT License](./LICENSE). You may use, modify and redistribute it under the terms of that license.
