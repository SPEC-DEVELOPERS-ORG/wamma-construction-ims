# Wamma Construction Integrated Management System — Backend

The **single, centralized backend** for Wamma Construction Integrated Management System. Both the `dashboard` and `frontend` connect to this same backend.

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer
- npm (bundled with Node.js)
- [MySQL](https://www.mysql.com/) 8.0 or newer

## Environment Setup

Copy `.env.example` to `.env` and fill in your local MySQL credentials. Never commit `.env` to version control.

```bash
cp .env.example .env
```

Default environment variables:

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | HTTP server port | `5000` |
| `NODE_ENV` | Runtime environment | `development` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL username | `root` |
| `DB_PASSWORD` | MySQL password | — |
| `DB_NAME` | MySQL database name | `wamma_construction_ims` |
| `CORS_ORIGINS` | Allowed frontend origins (comma-separated) | `http://localhost:5173,http://localhost:5174` |

## Database Setup

See [database/README.md](./database/README.md) for full details. Quick setup:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS wamma_construction_ims CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p wamma_construction_ims < database/schema.sql
```

## Installation & Running

```bash
npm install

# Development (auto-restart on file changes)
npm run dev

# Production
npm start
```

The API starts on `http://localhost:5000` by default.

## Health-Check Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Root API welcome message |
| `GET` | `/api/health` | Basic API liveness check |
| `GET` | `/api/health/db` | MySQL database connectivity check |

## Project Structure

```text
backend/
├── database/
│   ├── schema.sql        # MySQL tables, constraints, indexes
│   └── README.md         # Database schema and setup documentation
├── src/
│   ├── config/
│   │   ├── database.js   # MySQL connection pool and query helpers
│   │   └── env.js        # Loads environment variables from .env
│   ├── middleware/
│   │   ├── errorHandler.js # Centralized Express error handler
│   │   └── notFound.js     # 404 route handler
│   ├── routes/
│   │   ├── health.routes.js # API and database health-check routes
│   │   └── index.js         # Central API router
│   ├── app.js            # Express application configuration
│   └── server.js         # HTTP server entry point
├── .env.example
├── .gitignore
├── package.json
└── README.md
```
