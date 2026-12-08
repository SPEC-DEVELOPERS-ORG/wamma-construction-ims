# Wamma Construction Integrated Management System

An integrated management system for Wamma Construction, bringing projects, resources, finance, and workforce into a single platform.

## Overview

The system aims to streamline construction operations by centralizing:

- **Project management** — track projects, milestones, timelines, and progress.
- **Resource & inventory** — manage materials, equipment, and procurement.
- **Workforce** — manage staff, roles, attendance, and task assignments.
- **Finance** — budgeting, invoices, expenses, and reporting.
- **Dashboards & reports** — real-time insights for decision making.

## Status

🚧 Early development — structure and features are being defined.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer
- npm (bundled with Node.js)
- MySQL 8 or newer

### Installation & Running

Each application is self-contained and manages its own dependencies and `.env`.

#### Backend (API)

```bash
cd backend
npm install
cp .env.example .env   # then set your database values
npm run dev
```

The API starts on `http://localhost:5000`. Verify it with
`GET http://localhost:5000/api/health`.

#### Dashboard (admin)

```bash
cd dashboard
npm install
cp .env.example .env
npm run dev -- --port 5174
```

Runs on `http://localhost:5174`.

#### Frontend (user app)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev -- --port 5173
```

Runs on `http://localhost:5173`.

> The dashboard and frontend both set `VITE_API_URL` to the backend (`http://localhost:5000/api`).

## Maintained by

[SPEC Developers](https://github.com/SPEC-DEVELOPERS-ORG)

## Project Structure

This project is organized as a monorepo with three applications sharing **one** centralized backend:

```
wamma-construction-ims/
├── backend/     # Database, auth, shared services, APIs, core business logic (single source of truth)
├── dashboard/   # Admin dashboard — own env config, administrative operations
└── frontend/    # User-facing app — user interactions and role-based access control (RBAC)
```

> **Important:** The dashboard and frontend both connect to the **same** backend. Do not create separate backends for them.

Mentors initialize each of the three applications and keep the implementation clean.
