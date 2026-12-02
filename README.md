<img width="1902" height="925" alt="Screenshot 2026-12-02 at 15 02 37" src="https://github.com/user-attachments/assets/dc21dea0-39b8-4bf4-970f-3e14b9b22d29" />


# PostgreSQL Manager

A custom PostgreSQL database management platform built with **Next.js**, designed to connect to and manage a self-hosted PostgreSQL server.

## About the Project

The goal of this project is to build and maintain a fully independent PostgreSQL server infrastructure, without relying on third-party backend platforms such as Supabase.

The project includes developing a custom web-based dashboard that connects directly to the PostgreSQL server and provides tools for managing databases, tables, SQL queries, users, and other database operations.

The long-term goal is to create a platform with functionality similar to the Supabase Dashboard, while maintaining full control over the PostgreSQL server, API, and infrastructure.

## Main Goals

- **Own PostgreSQL Server** – Set up and manage a self-hosted PostgreSQL server.
- **Database Connection** – Establish a secure connection between the web application and PostgreSQL.
- **Dashboard** – Build a modern interface for managing the PostgreSQL server.
- **Database Management** – Create, view, and manage databases.
- **Table Editor** – Create tables, define columns, edit records, and manage table structures.
- **SQL Editor** – Write and execute SQL queries directly from the dashboard.
- **REST API** – Develop and manage a custom API connected to PostgreSQL.
- **Users & Roles** – Manage database users and permissions.
- **Security** – Implement authentication, authorization, and secure database access.
- **Backups** – Add database backup and restore functionality.

## Technology Stack

- **Next.js** – Web application and dashboard
- **TypeScript** – Application development
- **Tailwind CSS** – User interface styling
- **PostgreSQL** – Self-hosted relational database
- **Node.js** – Backend functionality
- **Docker** – Containerization and server deployment

## Getting Started

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd postgres-manager
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure PostgreSQL

You need your own running PostgreSQL server.

Configure the database connection using a `.env.local` file:

```env
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=your_password
PGDATABASE=postgres
```

Replace the example values with your PostgreSQL server credentials.

**Important:** Never commit `.env.local` or expose database credentials in a public repository.

### 4. Start the development server

```bash
npm run dev -- -p 3001
```

Open [http://localhost:3001](http://localhost:3001) in your browser.

## Project Structure

```text
postgres-manager/
├── src/
│   ├── app/
│   │   ├── api/          # Backend API routes
│   │   ├── databases/    # Database management
│   │   ├── table-editor/ # Table editor
│   │   ├── sql-editor/   # SQL editor
│   │   └── page.tsx      # Main dashboard
│   └── lib/
│       └── db.ts         # PostgreSQL connection
├── public/
├── .env.local            # Local environment variables
└── package.json
```

## Development Status

This project is under active development. Features are being implemented step by step, with the goal of creating a complete self-hosted PostgreSQL management platform.

## Vision

Build an independent alternative to hosted database platforms by combining a self-hosted PostgreSQL server, a custom REST API, and a fully functional database management dashboard.

**Full control. Own infrastructure. Your PostgreSQL server.**
