# PostgreSQL Manager

<p align="center">
  <img width="1902" height="920" alt="PostgreSQL Manager Dashboard" src="https://github.com/user-attachments/assets/c80475e6-b7cb-45f7-9c56-c113369d3b45" />
</p>

<h1 align="center">PostgreSQL Manager</h1>

<p align="center">
  A modern, self-hosted dashboard for managing PostgreSQL databases.
  <br />
  Open source. Secure. Fully under your control.
</p>

<p align="center">
  <a href="https://github.com/Mihael-Koic/PostgreSQL-Dashboard/blob/main/LICENSE">MIT License</a>
  ·
  <a href="https://github.com/Mihael-Koic/PostgreSQL-Dashboard/issues">Report an Issue</a>
  ·
  <a href="https://github.com/Mihael-Koic/PostgreSQL-Dashboard/issues">Request a Feature</a>
</p>

---

## Overview

**PostgreSQL Manager** is an open-source administration dashboard designed to make PostgreSQL database management easier.

It provides a clean interface for managing databases, tables, users, permissions, SQL queries, backups, authentication and API integrations.

Unlike hosted database platforms, PostgreSQL Manager connects directly to your PostgreSQL server. You control your infrastructure, credentials and data.

Run it locally, inside Docker, or on your own server.

## Features

### Database Management
- View all PostgreSQL databases.
- Create and delete databases.
- Monitor database sizes and connections.
- Inspect server information and statistics.

### Table Editor
- Browse database schemas and tables.
- Insert, edit and delete records.
- Create and modify table columns.
- Manage indexes and constraints.
- Export table data to CSV.

### SQL Editor
- Execute SQL queries directly.
- View query results.
- Browse query history.
- Export query results.

### Security & Permissions
- Enable Row-Level Security (RLS).
- Configure Force RLS.
- Create, edit and delete PostgreSQL policies.
- Manage PostgreSQL users and roles.
- Review SSL/TLS configuration.
- Inspect `pg_hba.conf` rules and extensions.

### Authentication
- Generate an application authentication schema.
- Register and authenticate application users.
- Manage user profiles and accounts.
- Enable or disable accounts.
- Change passwords.
- Revoke active sessions.
- Manage application authentication through API endpoints.

### Backups & Restore
- Create PostgreSQL backups using `pg_dump`.
- Download backup files.
- Restore backups into new databases.
- Manage backup storage.

### API
- Authenticated API route handlers.
- Built-in API documentation.
- Application authentication endpoints.
- Integration examples at `/api-docs`.

### Customization
- Light and dark themes.
- Custom accent colors.
- Multiple interface languages.

---

## Requirements

Before installing PostgreSQL Manager, make sure you have:

| Requirement | Version |
|---|---|
| Node.js | 20.9 or later |
| PostgreSQL | Accessible PostgreSQL server |
| Git | Latest recommended |
| Docker | Optional |
| `pg_dump` and `psql` | Optional, required for backup features |

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/Mihael-Koic/PostgreSQL-Dashboard.git

cd PostgreSQL-Dashboard
```

Alternatively, download the repository using GitHub's **Code → Download ZIP** option.

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create your local environment configuration:

```bash
cp .env.example .env.local
```

Open `.env.local` and configure the application.

**Required configuration:**

```env
AUTH_SECRET=your_long_random_secret
```

Generate a secure secret using Node.js:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

**Optional PostgreSQL configuration:**

```env
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGDATABASE=postgres
```

These values prefill the login form. Your actual database credentials are entered when signing in.

**Additional configuration:**

```env
# Optional fallback for session encryption
# PGPASSWORD=

# Backup directory
BACKUP_DIR=/absolute/path/to/backups

# PostgreSQL client tool paths
PG_DUMP_PATH=/path/to/pg_dump
PSQL_PATH=/path/to/psql

# Browser API origin restriction
CORS_ORIGIN=https://your-app.example.com

# Application authentication database
AUTH_DATABASE_URL=postgresql://pgm_auth_api:your-password@localhost:5432/postgres

# Disable registration by default
AUTH_ALLOW_SIGNUPS=false
```

> **Security:** Always use a unique, randomly generated `AUTH_SECRET` in production. Never commit `.env.local`, passwords, API tokens or database connection strings to Git.

---

## Application Authentication API

PostgreSQL Manager includes a separate authentication service for applications that need their own user accounts.

It creates an SQL schema called `pgm_auth` and exposes endpoints for registration, login, profiles and logout.

This is separate from the dashboard's PostgreSQL administrator login.

### Setup

1. Sign in to PostgreSQL Manager.
2. Open the Authentication page.
3. Review and apply the generated SQL schema.
4. Create a restricted PostgreSQL login role.
5. Grant the role access to the `pgm_auth` schema.
6. Configure `AUTH_DATABASE_URL`.
7. Set a secure `AUTH_SECRET` of at least 32 characters.
8. Keep `AUTH_ALLOW_SIGNUPS=false` until registration is ready.
9. Set it to `true` when you want to enable new account registration.
10. Restart the application.

Restrict `CORS_ORIGIN` to your application's exact origin and serve the API over HTTPS.

Your trusted reverse proxy must overwrite `X-Forwarded-For` and `X-Real-IP`, which are used for IP-based rate limiting.

### Available endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/identity/register` | Register a new user |
| POST | `/api/identity/login` | Authenticate a user |
| GET | `/api/identity/me` | Retrieve the current user |
| POST | `/api/identity/logout` | Log out the current user |

### Authentication security

- Passwords are hashed using scrypt.
- API tokens are randomly generated.
- Tokens expire after 12 hours.
- Only token hashes are stored in PostgreSQL.
- Administrative actions require an authenticated dashboard session.
- The Authentication page includes user search, pagination and account management.

Do not store browser bearer tokens in `localStorage`. Instead, proxy authentication through your application server and use secure, HTTP-only cookies.

**Current limitations:** Password-reset emails and external OIDC providers are not configured in this version. The authentication service requires its own `AUTH_DATABASE_URL`.

---

## Running the application

### Development mode

Start the development server:

```bash
npm run dev
```

Open your browser:

```text
http://localhost:3000
```

Sign in using your PostgreSQL connection details:

- Host
- Port
- Database
- Username
- Password

If port `3000` is already in use:

```bash
npm run dev -- --port 3001
```

Your PostgreSQL server must be reachable from the machine running the application.

For better security, use a PostgreSQL role with only the permissions required for your tasks. Some administration features require elevated privileges.

### Interactive demo

You can explore PostgreSQL Manager without connecting to a real PostgreSQL server.

Select **Try interactive demo** on the login screen.

The demo provides isolated sample data. Changes affect only the demo environment, SQL mutations are disabled, and sample data is cleared when you exit.

---

## Production deployment

Before deploying:

- Configure a unique production `AUTH_SECRET`.
- Set up HTTPS through a reverse proxy.
- Verify PostgreSQL connectivity.
- Configure appropriate database permissions.

Build the application:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

---

## Docker deployment

PostgreSQL Manager supports Docker Compose for simplified deployment.

The dashboard runs in its own container and connects to an existing PostgreSQL server. PostgreSQL itself is not bundled into the dashboard container.

### 1. Prepare Docker

Install Docker Engine or Docker Desktop with the Docker Compose plugin.

Copy the example configuration:

```bash
cp docker.env.example .env
```

For Windows PowerShell:

```powershell
Copy-Item docker.env.example .env
```

### 2. Configure Docker environment

Generate a secure secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Edit `.env` and configure:

```env
AUTH_SECRET=your_generated_secret

PGHOST=host.docker.internal
PGDATABASE=postgres
PGUSER=postgres
PGPORT=5432
```

The PostgreSQL host depends on your deployment:

| PostgreSQL location | Recommended host |
|---|---|
| Installed on the Docker host | `host.docker.internal` |
| Another Docker container | Container/service name |
| Remote PostgreSQL server | DNS name or server address |

**Important Docker networking notes:**

- `localhost` inside a container refers to that container, not your Mac or another container.
- Containers connecting to each other should share a Docker network.
- Remote PostgreSQL servers must allow secure connections from the Docker host.
- If your server requires TLS, configure `PGSSLMODE=require`.

The example Compose configuration provides `host.docker.internal` on Linux as well as Docker Desktop.

### 3. Build and start

From the repository root:

```bash
docker compose up -d --build
```

Check container status:

```bash
docker compose ps
```

View application logs:

```bash
docker compose logs -f dashboard
```

Open:

```text
http://localhost:3000
```

Sign in with your PostgreSQL credentials.

The dashboard is bound to `127.0.0.1` on the host by default. To change the port, update `DASHBOARD_PORT` in `.env`.

### 4. Deploy on your own server

To host PostgreSQL Manager on a Linux VPS:

1. Clone the repository.
2. Install Docker and Docker Compose.
3. Configure your `.env` file.
4. Set a strong `AUTH_SECRET`.
5. Configure access to your PostgreSQL server.
6. Start the application using Docker Compose.
7. Configure a reverse proxy with HTTPS or a protected Cloudflare Tunnel.

Start the application:

```bash
docker compose up -d --build
```

For remote deployments:

- Keep PostgreSQL private.
- Never expose port `5432` directly to the public internet.
- Use HTTPS for dashboard access.
- Consider Cloudflare Access or a VPN as an additional security layer.

If your reverse proxy runs in another Docker container, connect both containers to the same Docker network and proxy requests to:

```text
http://dashboard:3000
```

### 5. Updating the application

Pull the latest changes:

```bash
git pull
```

Rebuild and restart:

```bash
docker compose up -d --build
```

### Docker backup storage

Dashboard backups are stored in the named Docker volume:

```text
manager_backups
```

The backup volume remains available when containers are recreated.

Stop the application without deleting backups:

```bash
docker compose down
```

> **Warning:** Avoid `docker compose down -v` unless you intentionally want to delete the backup volume.

The PostgreSQL database is managed separately and is not stored inside the dashboard container.

The Docker image includes PostgreSQL 18 client tools (`pg_dump` and `psql`). When connecting to another PostgreSQL major version, check the Backups page for client compatibility.

---

## PostgreSQL client tools

The Backups page checks whether the required PostgreSQL command-line tools are available.

### macOS

Install using Homebrew:

```bash
brew install libpq
```

If the binaries are not available in your `PATH`, configure:

```env
PG_DUMP_PATH=/opt/homebrew/opt/libpq/bin/pg_dump
PSQL_PATH=/opt/homebrew/opt/libpq/bin/psql
```

For Intel Macs, the common installation path is:

```text
/usr/local/opt/libpq/bin/
```

### Debian / Ubuntu

```bash
sudo apt install postgresql-client
```

### Windows

Install PostgreSQL command-line tools and add their `bin` directory to your system `PATH`, or configure the binary paths manually.

> Whenever possible, use client tools compatible with your PostgreSQL server version.

---

## Security

PostgreSQL Manager is a powerful database administration tool. It can execute arbitrary SQL queries and perform operations using the privileges of the PostgreSQL role supplied at login.

Follow these security recommendations:

- **Network access:** Keep the dashboard on a trusted network.
- **HTTPS:** Use TLS through a properly configured reverse proxy for remote access.
- **Session security:** Configure a unique, long `AUTH_SECRET`.
- **Database permissions:** Prefer dedicated PostgreSQL roles with limited privileges instead of using the `postgres` superuser.
- **API tokens:** Treat bearer tokens like passwords and store them securely.
- **CORS:** CORS is not authentication. Keep authentication enabled and restrict `CORS_ORIGIN`.
- **Backups:** Backup files are plain SQL files and may contain sensitive information. Protect and regularly clean the backup directory.
- **Row-Level Security:** Review policies carefully before enabling RLS or Force RLS. Enabling RLS without appropriate policies can deny access to rows.

---

## Development

Contributions and improvements are welcome.

Before submitting changes, run the following checks:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

For bug reports, include:

- The affected page or feature.
- Steps to reproduce the issue.
- Expected behavior.
- Relevant sanitized logs.

For larger changes, open an issue first to discuss the proposed implementation.

Never include passwords, API tokens, connection strings or sensitive database contents in bug reports.

---

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── table-admin/       # RLS, policies and table operations
│   │   └── identity/          # Application authentication API
│   │
│   ├── authentication/        # Authentication setup and integration
│   ├── table-editor/          # Table and row management
│   ├── sql-editor/            # SQL editor and query history
│   ├── databases/             # Database management
│   ├── users/                 # PostgreSQL users and roles
│   ├── security/              # Security overview
│   ├── backups/               # Backup and restore
│   ├── settings/              # Application settings
│   └── api-docs/              # API documentation
│
├── components/                # Shared UI components
└── lib/                       # Database, sessions and utilities
```

---

## License

PostgreSQL Manager is distributed under the **MIT License**.

You are free to use, modify and redistribute this project according to the terms of the license.

See the [LICENSE](./LICENSE) file for more information.

---

<p align="center">
  <strong>PostgreSQL Manager</strong>
  <br />
  Manage your databases. Own your infrastructure.
  <br /><br />
  <a href="https://github.com/Mihael-Koic/PostgreSQL-Dashboard">GitHub Repository</a>
</p>
