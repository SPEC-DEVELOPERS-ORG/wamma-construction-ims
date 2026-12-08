# Wamma Construction Integrated Management System — Backend

The **single, centralized backend** for Wamma Construction Integrated Management System. Both the [dashboard](../dashboard) and [frontend](../frontend) connect to this same backend — do not create separate backends for them.

## Responsibilities

- **Database** — data models, migrations, and persistence.
- **Authentication & authorization** — identity, sessions/tokens, and permission checks.
- **Shared services & modules** — reusable domain and infrastructure logic.
- **APIs** — the contract consumed by both the dashboard and frontend.
- **Core business logic** — the single source of truth for all rules.

## Environment

Uses its own `.env` (copy `.env.example` and fill in your values). Keep secrets out of version control.

```bash
cp .env.example .env
```

## Getting Started

```bash
npm install

# Development (auto-restart on file changes)
npm run dev

# Production
npm start
```

The API starts on `http://localhost:5000` by default. Verify it with
`GET http://localhost:5000/api/health`.

## Project Structure

```
src/
├── config/       # Environment and database configuration
├── controllers/  # Request handlers
├── middleware/   # Express middleware
├── models/       # Data models
├── routes/       # API route definitions
├── services/     # Business logic and shared services
├── app.js        # Express application setup
└── server.js     # HTTP server entry point
```

## Status

🚧 To be initialized by mentors. Keep the implementation clean and modular.
