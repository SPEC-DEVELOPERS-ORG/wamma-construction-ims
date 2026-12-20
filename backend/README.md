# Wamma Construction Integrated Management System — Backend

The **single, centralized backend** for Wamma Construction Integrated Management System. Both the `dashboard` and `frontend` connect to this same backend.

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer
- npm (bundled with Node.js)
- [MySQL](https://www.mysql.com/) 8.0 or newer

## Environment Setup

Copy `.env.example` to `.env` and fill in your local MySQL credentials and `JWT_SECRET`. Never commit `.env` to version control.

```bash
cp .env.example .env
```

Default environment variables:

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | HTTP server port | `5000` |
| `NODE_ENV` | Runtime environment (`development`, `test`, `production`) | `development` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL username | `root` |
| `DB_PASSWORD` | MySQL password | — |
| `DB_NAME` | MySQL database name | `wamma_construction_ims` |
| `JWT_SECRET` | HMAC-SHA256 secret for JWTs (32+ chars required in production) | — |
| `JWT_EXPIRES_IN` | Access token expiration | `15m` |
| `CORS_ORIGINS` | Allowed frontend origins (comma-separated) | `http://localhost:5173,http://localhost:5174` |
| `TRUST_PROXY` | Reverse-proxy trust setting (`1`, `true`, `false`, or a proxy subnet/IP) | `1` |
| `RATE_LIMIT_WINDOW_MS` | General API rate-limit window | `900000` |
| `RATE_LIMIT_MAX` | General API requests allowed per window and IP | `200` |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Authentication rate-limit window | `900000` |
| `AUTH_RATE_LIMIT_MAX` | Authentication requests allowed per window and IP | `20` |
| `ADMIN_RATE_LIMIT_WINDOW_MS` | Administrator route rate-limit window | `900000` |
| `ADMIN_RATE_LIMIT_MAX` | Administrator requests allowed per window and IP | `60` |
| `SEED_ADMIN_EMAIL` | Initial system admin email for `npm run db:seed` | `admin@wamma.com` |
| `SEED_ADMIN_PASSWORD` | Initial system admin password (required in production) | `Admin@123456` (dev only) |
| `SEED_DEMO_USERS` | Seed demo company and demo role accounts | `true` (non-prod) |

## Database Setup, Migration & Seeding

See [database/README.md](./database/README.md) for full details. Quick setup:

```bash
# Fresh database
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS wamma_construction_ims CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p wamma_construction_ims < database/schema.sql

# Or align an existing database idempotently
npm run db:migrate

# Seed core roles, first system admin, demo company, and demo role users
npm run db:seed
```

## Installation, Testing & Running

```bash
npm install

# Run unit & API tests
npm test

# Development (auto-restart on file changes)
npm run dev

# Production
npm start
```

The API starts on `http://localhost:5000` by default.

## API Conventions & Contracts

- Platform conventions: [../docs/api-conventions.md](../docs/api-conventions.md)
- Auth API contract: [../docs/auth-api-contract.md](../docs/auth-api-contract.md)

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
│   ├── migrations/       # SQL migration scripts
│   ├── schema.sql        # Unified MySQL tables, constraints, indexes, core roles
│   └── README.md         # Database schema and setup documentation
├── src/
│   ├── config/
│   │   ├── database.js   # MySQL connection pool and query helpers
│   │   └── env.js        # Loads, normalizes, and validates environment variables
│   ├── constants/
│   │   └── roles.js      # Canonical roles and RBAC permission matrix
│   ├── controllers/      # Route handlers
│   ├── middleware/
│   │   ├── authMiddleware.js # protect, requireRole, requirePermission, requireCompany, requireSystemAdmin
│   │   ├── validateAuth.js   # Auth payload validation
│   │   ├── errorHandler.js   # Centralized Express error handler
│   │   └── notFound.js       # 404 route handler
│   ├── models/           # Parameterized MySQL data access
│   ├── routes/           # Express routers (/auth, /departments, /employees, /projects, /health)
│   ├── scripts/
│   │   ├── migrate.js    # Idempotent auth/workspace schema migration runner
│   │   └── seed.js       # Idempotent roles, admin, demo company & demo users seeder
│   ├── services/         # Business logic
│   ├── utils/            # AppError and shared utilities
│   ├── app.js            # Express application and CORS configuration
│   └── server.js         # HTTP server entry point
├── tests/
│   └── auth.test.js      # Automated unit and integration tests
├── .env.example
├── .gitignore
├── package.json
└── README.md
```
