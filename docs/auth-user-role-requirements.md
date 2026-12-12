# Wamma Construction Integrated Management System (WCIMS)
## User and Role Requirements Document

**Module:** Authentication & Access Control (RBAC)  
**Assigned Track:** Member 2 — Authentication (Backend)  
**Branch:** `feature/backend-auth-foundation`  
**Status:** Week 1 Deliverable (Proposed for Team Leader Sign-Off)

---

## 1. Purpose and Scope

This document defines the user authentication requirements, core system roles, and Role-Based Access Control (RBAC) permission rules for the Wamma Construction Integrated Management System (WCIMS). It synthesizes:

- The **WCIMS Phase 1 Documentation** (FR-01 to FR-05, NFR-01, NFR-02, NFR-10, BR-02).
- The **MySQL 8 Database Schema** (`backend/database/schema.sql`) and **IMS ERD**.
- The **Week 1 Authentication Foundation** brief (`administrator`, `project_manager`, `engineer`, `worker`) and future **Company Workspace** multi-tenancy track.

---

## 2. Authentication Functional Requirements

| ID | Requirement | Description | Phase 1 Ref |
|---|---|---|---|
| **AUTH-FR-01** | User Registration | Allow new users to register with full name, unique email, password, and optional phone number. Public self-registration assigns the lowest-privilege default role (`worker`) to prevent privilege escalation. | FR-01, NFR-01 |
| **AUTH-FR-02** | User Login | Authenticate a registered user using email and password, verify account active status (`is_active = 1`), verify bcrypt password hash, and issue a signed JWT access token. | FR-01, UC-01 |
| **AUTH-FR-03** | Authenticated Session Profile | Allow a signed-in user to retrieve their own profile, active role, permissions, and (when company workspaces are enabled) active company memberships (`GET /api/auth/me`). | FR-04, FR-05 |
| **AUTH-FR-04** | Password Change | Allow an authenticated user to change their password after verifying their current password. | FR-05 |
| **AUTH-FR-05** | Logout | Support explicit sign-out (`POST /api/auth/logout`) instructing clients to discard tokens; prepare for future server-side token revocation via `token_version`. | FR-01 |
| **AUTH-FR-06** | Role-Based Access Enforcement | Enforce role and permission checks on the Express API server for every protected route before executing business logic or accessing MySQL records. | FR-04, NFR-01, BR-02 |
| **AUTH-FR-07** | Account Administration | Allow `administrator` accounts to create, edit, assign roles to, and activate/deactivate user accounts (planned in User Management follow-up). | FR-02, FR-03, UC-02 |
| **AUTH-FR-08** | Company Workspace Switching & Invitations | Support multi-company memberships where a user logs in, inspects approved company memberships, selects an active workspace (`POST /api/auth/select-company`), or accepts an email invitation (`POST /api/auth/accept-invitation`). | Assigned Track |

---

## 3. Non-Functional & Security Requirements

| ID | Category | Requirement |
|---|---|---|
| **AUTH-NFR-01** | Password Hashing | Passwords must never be stored in plain text. Hash passwords using `bcryptjs` with a cost factor of at least `12` (`>= 10` minimum). |
| **AUTH-NFR-02** | Stateless Token Security | Issue HMAC-SHA256 JWT tokens signed with `process.env.JWT_SECRET` and short expiration (`15m` default via `JWT_EXPIRES_IN`). |
| **AUTH-NFR-03** | Input Validation & Injection Resistance | Validate all auth payloads (email format, required fields, password >= 8 chars) before DB queries; use parameterized SQL (`?` placeholders) via `mysql2/promise`. |
| **AUTH-NFR-04** | Generic Authentication Errors | Return generic `401 Unauthorized` messages (`"Invalid email or password."`) on failed login so attackers cannot enumerate valid emails. |
| **AUTH-NFR-05** | Inactive Account Blocking | Reject login and protected requests for accounts with `is_active = 0` (`403 Forbidden` / `401 Unauthorized`). |
| **AUTH-NFR-06** | Least Privilege | Public registration cannot self-assign `administrator`, `project_manager`, or `engineer`. Elevated roles are assigned only by an `administrator` or valid invitation. |
| **AUTH-NFR-07** | Accountability | Store `created_at`, `updated_at`, and `last_login` timestamps on `users`. |

---

## 4. User Roles Definition

### 4.1 Week 1 Core Roles (Initial Foundation)

Per the team leader's specification, the authentication foundation defines four primary operational roles (stored lowercase in `roles.name`):

| Role Key | Display Name | Responsibility Summary |
|---|---|---|
| `administrator` | System Administrator | Manages users, roles, system configuration, company workspaces, and oversees all modules. |
| `project_manager` | Project Manager | Manages assigned construction projects, milestones, tasks, schedules, project budgets/expenses, team assignments, and approves project-level requests. |
| `engineer` | Site / Project Engineer | Executes technical project tasks, updates milestone/task progress, submits material and equipment requests, logs material usage, and views assigned project documents and inventory. |
| `worker` | Field Worker / Employee | Default self-registration role. Views own profile and assigned tasks, logs attendance, and submits basic requests (leave/material requests). |

### 4.2 Mapping to Phase 1 Documentation Extended Roles

The Phase 1 SRS (`Table 5.4: Role and permission matrix`) also identifies specialized administrative roles (`general_manager`, `hr_officer`, `finance_officer`, `procurement_officer`, `storekeeper`, `department_manager`). Because roles are stored in the `roles` database table and checked via permission keys (`requirePermission(...)`), the module supports the four core Week 1 roles immediately and can seamlessly expand to the specialized Phase 1 roles without rewriting middleware:

| Week 1 Core Role | Phase 1 SRS Equivalent / Future Split |
|---|---|
| `administrator` | System Administrator (`Adm`) |
| `project_manager` | Project Manager (`PM`), Department Manager (`DM`), General Manager (`GM`) |
| `engineer` | Technical Staff / Storekeeper / Procurement Liaison (project execution & material requests) |
| `worker` | Employee (`Emp`) |

---

## 5. Agreed Permission Rules (RBAC Matrix)

Legend:
- `manage` — Create, read, update, and deactivate/delete within scope
- `approve` — Approve or reject workflow requests
- `submit` — Create/submit new requests or logs
- `read` — View records (full or within assigned project/own scope)
- `-` — No access (`403 Forbidden`)

| Resource / Permission Domain | `administrator` | `project_manager` | `engineer` | `worker` |
|---|---|---|---|---|
| **Users & Roles** (`users:manage`, `roles:manage`) | `manage` | `-` | `-` | `-` |
| **Own Profile & Password** (`profile:read`, `profile:update`) | `manage` | `manage` | `manage` | `manage` |
| **Employees & Attendance** (`employees:read`, `attendance:submit`) | `manage` | `read` | `read`, `submit` | `read (own)`, `submit (own)` |
| **Projects & Milestones** (`projects:manage`, `projects:read`) | `manage` | `manage (assigned)` | `read (assigned)` | `read (assigned)` |
| **Tasks** (`tasks:manage`, `tasks:update_status`) | `manage` | `manage` | `read`, `update_status` | `read (own)`, `update_status (own)` |
| **Material & Leave Requests** (`requests:submit`, `requests:approve`) | `manage` | `submit`, `approve` | `submit`, `read` | `submit (own)`, `read (own)` |
| **Inventory & Equipment** (`inventory:read`, `inventory:manage`) | `manage` | `read`, `submit` | `read`, `submit` | `read` |
| **Finance (Expenses & Invoices)** (`finance:read`, `finance:manage`) | `manage` | `read (project)` | `-` | `-` |
| **Documents** (`documents:read`, `documents:upload`) | `manage` | `manage (project)` | `read`, `upload` | `read (permitted)` |
| **Dashboards & Reports** (`reports:read`) | `read (all)` | `read (project)` | `read (project)` | `-` |

### Key Business Rules for Permissions (from Phase 1 BR-01 to BR-10)
1. **BR-02 (Server-Side RBAC):** Every protected API endpoint checks both authentication (`protect`) and authorization (`requireRole` / `requirePermission`).
2. **BR-01 & BR-09 (Self-Approval Prevention):** A user cannot approve their own submitted request, even if they hold `project_manager` or `administrator` role.
3. **Workspace Isolation (Multi-Company Track):** When company workspace mode is active, a token without an active `companyId` (`requireCompany`) cannot access company-scoped resources (`403 Forbidden`).
