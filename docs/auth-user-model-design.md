# Wamma Construction Integrated Management System (WCIMS)
## Agreed User Model Design

**Module:** Authentication & Access Control  
**Branch:** `feature/backend-auth-foundation`  
**Note on Shared Files:** Per team guidelines, Member 2 has **not** modified `backend/src/config/database.js`, `backend/src/server.js`, `backend/src/app.js`, or `backend/database/schema.sql`. Schema additions are proposed in `docs/auth-schema-proposal.sql` for leader review.

---

## 1. Reconciliation of Existing Project Schemas

Across the project artifacts, three user table definitions exist. This design reconciles them into one unified model compatible with the leader's `backend/database/schema.sql`:

| Source | Fields Defined | Reconciliation Decision |
|---|---|---|
| **Leader `backend/database/schema.sql`** (`staging`) | `roles(id, name, description, created_at)`<br>`users(id, role_id, full_name, email, password_hash, phone, is_active, created_at, updated_at)` | **Adopted as the core baseline.** All Week 1 auth queries target these exact column names. |
| **IMS ERD Diagram** (MySQL 8) | `users(id, employee_id, username, password_hash, role, is_active, last_login, created_at, updated_at)` | **Proposed additive columns on `users`:** `employee_id` (nullable FK to `employees.id`), `username` (nullable UNIQUE), and `last_login` (nullable DATETIME). Normalized `role_id` FK is retained over raw `role` string. |
| **Phase 1 SRS** (`Table 5.2`) | `roles(id, name)`<br>`users(id, role_id, employee_id, name, email, password, status)` | Mapped cleanly: `name` -> `full_name`, `password` -> `password_hash`, `status` -> `is_active` (`TINYINT(1)`). |

---

## 2. Core Data Dictionary

### 2.1 `roles` Table (Existing in `schema.sql`)

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `INT` | `PRIMARY KEY AUTO_INCREMENT` | Unique role identifier |
| `name` | `VARCHAR(50)` | `NOT NULL UNIQUE` | Canonical role key (`administrator`, `project_manager`, `engineer`, `worker`) |
| `description` | `TEXT` | `NULL` | Human-readable summary of role responsibilities |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Creation timestamp |

**Seeded Week 1 Roles:**
1. `administrator` — System Administrator (full system access)
2. `project_manager` — Project Manager (project planning, teams, approvals)
3. `engineer` — Site / Project Engineer (technical execution, tasks, material requests)
4. `worker` — Field Worker / Employee (default self-registration role)

---

### 2.2 `users` Table (Baseline + Proposed Enhancements)

| Column | Type | Constraints | Origin | Description |
|---|---|---|---|---|
| `id` | `INT` | `PRIMARY KEY AUTO_INCREMENT` | Baseline | Unique user identifier |
| `role_id` | `INT` | `NOT NULL`, `FK -> roles(id)` (`ON UPDATE CASCADE ON DELETE RESTRICT`) | Baseline | Assigned system role |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Baseline | User's full display name |
| `email` | `VARCHAR(150)` | `NOT NULL UNIQUE` | Baseline | Primary login identifier (stored lowercase) |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Baseline | `bcryptjs` hash (never returned in API responses) |
| `phone` | `VARCHAR(30)` | `NULL` | Baseline | Contact phone number |
| `is_active` | `TINYINT(1)` | `NOT NULL DEFAULT 1` | Baseline | `1 = active`, `0 = deactivated/suspended` |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Baseline | Registration timestamp |
| `updated_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | Baseline | Last profile/password update |
| `username` | `VARCHAR(50)` | `NULL UNIQUE` | Proposed (ERD) | Optional short handle for internal lookup |
| `employee_id` | `INT` | `NULL UNIQUE`, `FK -> employees(id)` (`ON DELETE SET NULL`) | Proposed (ERD/SRS) | Optional link to HR `employees` record |
| `last_login` | `DATETIME` | `NULL` | Proposed (ERD) | Updated on successful `POST /api/auth/login` |

---

## 3. Proposed Company Workspace Extension (Phase 2)

To support Member 2's full **Authentication & Companies** track (company workspaces, multi-company memberships, and invite onboarding), the following additive tables are proposed in `docs/auth-schema-proposal.sql`:

1. **`system_admins`**: `(user_id INT PRIMARY KEY FK -> users.id, created_at DATETIME)` — Platform-level super-administrators who can approve companies.
2. **`companies`**: `(id INT PK, name VARCHAR(150) NOT NULL, code VARCHAR(50) UNIQUE, status ENUM('PENDING','APPROVED','SUSPENDED') DEFAULT 'PENDING', created_by INT FK -> users.id, created_at, updated_at)` — Tenant construction companies/workspaces.
3. **`company_memberships`**: `(id INT PK, user_id INT FK, company_id INT FK, role_id INT FK, project_id INT NULL, status ENUM('ACTIVE','INVITED','SUSPENDED') DEFAULT 'ACTIVE', UNIQUE(user_id, company_id))` — Scopes a user's role within a specific company workspace.
4. **`invitations`**: `(id INT PK, company_id INT FK, email VARCHAR(150), role_id INT FK, token_hash CHAR(64) UNIQUE, status ENUM('PENDING','ACCEPTED','EXPIRED','REVOKED'), expires_at DATETIME, accepted_at DATETIME NULL, invited_by INT FK)` — Secure SHA-256 hashed invitation links for onboarding users into a company workspace.

---

## 4. Security & Data Exposure Rules

- **Never return `password_hash`** in any model query returned to controllers or serialized to JSON.
- **Normalize emails** (`trim().toLowerCase()`) before both `INSERT` and `SELECT`.
- **Single-Company vs Multi-Company Compatibility:** Until the leader merges `docs/auth-schema-proposal.sql` into `backend/database/schema.sql`, `userModel.js` treats `last_login` and company workspace queries safely so core authentication works seamlessly on the baseline schema.
