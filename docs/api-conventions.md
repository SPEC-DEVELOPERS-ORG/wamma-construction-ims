# Wamma Construction Integrated Management System (WCIMS)
## Backend API & Platform Conventions

**Audience:** All Backend, Frontend (`frontend/`), and Admin Dashboard (`dashboard/`) contributors  
**Base URL (Local):** `http://localhost:5000/api`  
**Content-Type:** `application/json; charset=utf-8`  
**Authentication:** `Authorization: Bearer <accessToken>` (JWT HS256)

---

## 1. Architecture & Single Source of Truth

- `backend/` is the **single, centralized API and MySQL database layer** for both `frontend/` (default `http://localhost:5173`) and `dashboard/` (default `http://localhost:5174`).
- Do **not** create separate backend services for the frontend or dashboard.
- Both client apps configure `VITE_API_URL=http://localhost:5000/api`.

### Layering Convention (`backend/src/`)

| Layer | Directory | Responsibility |
|---|---|---|
| Routes | `src/routes/` | Mount paths, apply `protect` / RBAC middleware, apply request validators, map to controllers |
| Middleware | `src/middleware/` | Auth (`protect`, `requireRole`, `requirePermission`, `requireCompany`, `requireSystemAdmin`), payload validation, `notFound`, `errorHandler` |
| Controllers | `src/controllers/` | Extract validated params/query/body, call services, return standard JSON envelopes |
| Services | `src/services/` | Business rules, transactions, throw `AppError(message, statusCode)` on rule/not-found failures |
| Models | `src/models/` | Parameterized SQL (`?` placeholders) using `mysql2/promise` pool/connections; never return `password_hash` or `token_hash` |
| Constants | `src/constants/` | Canonical enums and RBAC permission mappings (`roles.js`) |

---

## 2. URL & Resource Naming

- Prefix all API endpoints with `/api`.
- Use **plural lowercase `kebab-case` nouns** for resource collections:
  - `/api/health`, `/api/health/db`
  - `/api/auth/*`
  - `/api/departments`
  - `/api/employees`
  - `/api/projects`
- Use nested paths for sub-resources and relationships:
  - `GET /api/projects/:id/assignments`
  - `POST /api/projects/:id/assignments`
  - `DELETE /api/projects/:id/assignments/:employeeId`
  - `GET /api/employees/:id/projects`
  - `PATCH /api/auth/me/password`
- Route path parameters for primary keys must be positive integers (`:id`).

---

## 3. Standard Response Envelopes

Every endpoint must return JSON with a boolean `success` field.

### 3.1 Success — Single Resource or Action
```json
{
  "success": true,
  "message": "Optional human-readable status message",
  "data": {}
}
```

### 3.2 Success — Collection (with optional pagination `meta`)
```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```
> For delete/logout actions that do not return a resource body, return `{ "success": true, "message": "..." }` with status `200`.

### 3.3 Error Response
```json
{
  "success": false,
  "message": "Human-readable error description"
}
```
- Never leak raw SQL queries, DB credentials, or internal stack traces in production.
- `errorHandler` attaches `stack` **only** when `NODE_ENV=development`.
- Use `AppError(message, statusCode)` in services and validation middleware rather than manually formatting ad-hoc error shapes in controllers.

---

## 4. Standard HTTP Status Codes

| Status | Usage |
|---|---|
| `200 OK` | Successful `GET`, `PUT`, `PATCH`, `DELETE` (with JSON message), or action (`login`, `logout`, `select-company`) |
| `201 Created` | Resource created (`POST /api/auth/register`, `POST /api/projects`, etc.) |
| `400 Bad Request` | Validation error, malformed JSON, invalid ID/enum, or invalid/expired invitation |
| `401 Unauthorized` | Missing/invalid/expired JWT, bad login credentials, unavailable/deactivated account |
| `403 Forbidden` | Authenticated user lacks required role/permission, `is_active = 0` on login, self-role escalation, missing company context, or CORS blocked origin |
| `404 Not Found` | Unknown route (`notFound` middleware) or resource ID does not exist |
| `409 Conflict` | Unique constraint violation (duplicate email, project code, employee code, department name, existing membership) |
| `500 Internal Server Error` | Unexpected server failure or missing server configuration (`JWT_SECRET`) |
| `503 Service Unavailable` | Database health check failure (`/api/health/db`) |

---

## 5. Authentication & RBAC Conventions

### 5.1 JWT Access Token
- Sent via header: `Authorization: Bearer <accessToken>`
- Signed with `HS256` using `JWT_SECRET` (default TTL `JWT_EXPIRES_IN=15m`).
- Claims attached to `req.user` by `protect`:
  ```json
  {
    "id": "1",
    "role": "administrator",
    "roleId": 1,
    "companyId": "1",
    "isSystemAdmin": true,
    "permissions": ["*"]
  }
  ```

### 5.2 Route Protection Middleware (`src/middleware/authMiddleware.js`)
All non-public routes **must** apply `protect` followed by either `requirePermission(...)` or `requireRole(...)`:

```js
import {
  protect,
  requireCompany,
  requireSystemAdmin,
  requireRole,
  requirePermission,
  requireAnyPermission,
} from "../middleware/authMiddleware.js";

router.use(protect);
router.get("/", requirePermission("projects:read"), getAllProjects);
router.post("/", requirePermission("projects:manage"), createProjectHandler);
```

- `protect`: Verifies JWT Bearer token and populates `req.user` (`401` if invalid/missing).
- `requirePermission(...keys)`: User's role must hold **all** specified permission keys (`403` otherwise). `administrator` (`*`) passes all permission checks.
- `requireAnyPermission(...keys)`: User's role must hold **at least one** of the specified keys (`403` otherwise).
- `requireRole(...roles)`: User's role must match one of the listed canonical role names (`403` otherwise).
- `requireCompany`: Requires `req.user.companyId` from `POST /api/auth/select-company` (`403` otherwise).
- `requireSystemAdmin`: Requires `req.user.isSystemAdmin === true` (`403` otherwise).

### 5.3 Core Roles & Current Protected Routes

Canonical roles in `roles` table (`src/constants/roles.js`):
1. `administrator` — Full platform access (`*`)
2. `project_manager` — Project management, assignments, team reads, approvals, project budgets
3. `engineer` — Technical tasks, project/inventory/employee reads, material requests, document uploads
4. `worker` — Self-registration default; own tasks, attendance, basic requests, project/department reads

| Resource Group | Read Access | Write / Manage Access |
|---|---|---|
| `/api/health`, `/api/health/db` | Public | — |
| `/api/auth/register`, `/login`, `/accept-invitation` | Public | — |
| `/api/auth/me`, `/me/password`, `/roles`, `/select-company`, `/logout` | `protect` | `protect` |
| `/api/departments/*` | `protect` + `departments:read` | `protect` + `departments:manage` |
| `/api/employees/*` | `protect` + `employees:read` | `protect` + `employees:manage` |
| `/api/projects/*` | `protect` + `projects:read` | `protect` + `projects:manage` |

---

## 6. Database, Validation & Security Rules

1. **Parameterized SQL Only:** Always pass user input via `?` placeholders (`db.execute` / `db.query`). Never interpolate user strings into SQL.
2. **Email Normalization:** Normalize all emails with `trim().toLowerCase()` before querying or inserting.
3. **Password Hashing:** Always hash with `bcryptjs` (`BCRYPT_ROUNDS = 12`). Never return `password_hash` or `token_hash` in API responses.
4. **Input Validation:** Validate required fields, string lengths, positive integer IDs, and allowed enums before calling models. Reject privilege escalation attempts on public endpoints with `403`.
5. **Charset & Timestamps:** All MySQL tables use `InnoDB`, `utf8mb4`, and `utf8mb4_unicode_ci`. Use ISO 8601 date strings (`YYYY-MM-DD`) for `DATE` fields and UTC ISO timestamps for JSON `DATETIME` responses.

---

## 7. CORS & Environment Configuration

### Required & Optional Environment Variables (`backend/.env`)

| Variable | Required | Default | Notes |
|---|---|---|---|
| `PORT` | No | `5000` | HTTP listen port |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `DB_HOST` | Yes | `localhost` | MySQL host |
| `DB_PORT` | No | `3306` | MySQL port |
| `DB_USER` | Yes | `root` | MySQL user |
| `DB_PASSWORD` | Prod Yes | `""` | MySQL password |
| `DB_NAME` | Yes | `wamma_construction_ims` | Target database |
| `JWT_SECRET` | **Yes** | — | Min 32 chars in production (`validateStartupEnv` enforces this) |
| `JWT_EXPIRES_IN` | No | `15m` | Access token lifetime |
| `CORS_ORIGINS` | No | `http://localhost:5173,http://localhost:5174` | Comma-separated allowed browser origins (trailing slashes normalized) |
| `TRUST_PROXY` | No | `1` | Reverse-proxy trust setting used for client-IP rate limiting |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | General API rate-limit window in milliseconds |
| `RATE_LIMIT_MAX` | No | `200` | General API requests per IP per window |
| `AUTH_RATE_LIMIT_WINDOW_MS` | No | `900000` | Authentication rate-limit window |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Authentication requests per IP per window |
| `ADMIN_RATE_LIMIT_WINDOW_MS` | No | `900000` | Administrator route rate-limit window |
| `ADMIN_RATE_LIMIT_MAX` | No | `60` | Administrator requests per IP per window |
| `SEED_ADMIN_NAME` | No | `Wamma System Admin` | Used by `npm run db:seed` |
| `SEED_ADMIN_EMAIL` | No | `admin@wamma.com` | Used by `npm run db:seed` |
| `SEED_ADMIN_PASSWORD` | Prod Seed | `Admin@123456` (dev only) | Must be explicitly set in production |
| `SEED_DEMO_USERS` | No | `true` (non-prod) / `false` (prod) | Controls seeding demo company & demo accounts |
| `SEED_DEMO_PASSWORD` | No | `Demo@123456` | Dev/staging password for demo role accounts |

### CORS Behavior
- Configured centrally in `backend/src/app.js` via `createCorsOptions()` and `parseCorsOrigins()`.
- `credentials: true` is enabled with explicit allowed methods (`GET, POST, PUT, PATCH, DELETE, OPTIONS`) and headers (`Content-Type, Authorization, X-Requested-With, X-Company-Id`).
- Requests without an `Origin` header (server-to-server, `curl`, automated tests) are allowed; disallowed browser origins receive `403`.

---

## 8. Database Setup, Migration & Seeding Commands

Run from `backend/`:

```bash
# 1. Fresh database import
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS wamma_construction_ims CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p wamma_construction_ims < database/schema.sql

# 2. Or migrate an existing database idempotently
npm run db:migrate

# 3. Seed core roles, first system admin, demo company, and demo users
npm run db:seed
```
