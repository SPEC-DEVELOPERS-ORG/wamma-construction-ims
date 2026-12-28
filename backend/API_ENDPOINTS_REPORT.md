# API Endpoints and Documentation Report

> Source: the OpenAPI definition on the `staging` branch. This report describes the documented API contract; it does not claim that every route is implemented on `feature/inventory-reporting-foundation`.

## Overview

- **API:** Wamma Construction Integrated Management System (WCIMS) API (version 1.0.0)
- **Base path:** `/api` (local default: `http://localhost:5000/api`)
- **Documented operations:** 55
- **Interactive Swagger UI:** `/api/docs`
- **OpenAPI JSON:** `/api/docs.json`
- **Machine-readable specification:** [openapi.json](./openapi.json)
- **Source OpenAPI definition:** [staging backend Swagger spec](https://github.com/SPEC-DEVELOPERS-ORG/wamma-construction-ims/blob/staging/backend/src/docs/swagger.js)

## Authentication

Public operations do not require a token. Protected operations require a valid JWT in the `Authorization: Bearer <token>` header. Obtain a token through `POST /api/auth/login` or `POST /api/auth/register`; in Swagger UI, use **Authorize** and paste the token without the `Bearer ` prefix.

## Endpoints

### Health

Service and MySQL connectivity checks

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| GET | `/health` | API liveness check | Public | 200 |
| GET | `/health/db` | MySQL database connectivity check | Public | 200 |

### Auth

Registration, login, JWT sessions, password changes, and company workspaces

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| POST | `/auth/register` | Public user registration (assigns default worker role) | Public | 201 |
| POST | `/auth/login` | Authenticate with email and password | Public | 200 |
| POST | `/auth/accept-invitation` | Accept a company workspace invitation | Public | 201 |
| GET | `/auth/me` | Get authenticated user profile, role, permissions, and active company | JWT | 200 |
| PATCH | `/auth/me/password` | Change own password and invalidate older sessions | JWT | 200 |
| GET | `/auth/roles` | List defined roles and RBAC permissions | JWT | 200 |
| POST | `/auth/select-company` | Issue a company-scoped JWT for an active membership | JWT | 200 |
| POST | `/auth/logout` | Revoke the current JWT access token | JWT | 200 |

### Admin Users

Administrator-only user provisioning, role assignment, and account status control

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| GET | `/auth/users` | List user accounts (Administrator only, live DB active/role verified) | JWT | 200 |
| POST | `/auth/users` | Create a user account with any system role (Administrator only) | JWT | 201 |
| PATCH | `/auth/users/{id}/role` | Assign a new role to a user and invalidate their existing tokens (Administrator only, cannot self-modify) | JWT | 200 |
| PATCH | `/auth/users/{id}/status` | Activate or deactivate a user account (Administrator only, cannot self-deactivate) | JWT | 200 |

### Departments

Company department CRUD

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| GET | `/departments` | List departments with pagination and search | JWT | 200 |
| POST | `/departments` | Create a department (Administrator) | JWT | 201 |
| GET | `/departments/{id}` | Get department by ID | JWT | 200 |
| PUT | `/departments/{id}` | Update department (Administrator) | JWT | 200 |
| PATCH | `/departments/{id}` | Partially update department (Administrator) | JWT | 200 |
| DELETE | `/departments/{id}` | Delete department (Administrator) | JWT | 200 |

### Employees

Employee records and project assignment lookups

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| GET | `/employees` | List employees with pagination and filters | JWT | 200 |
| POST | `/employees` | Create an employee (Administrator) | JWT | 201 |
| GET | `/employees/{id}` | Get employee by ID | JWT | 200 |
| PUT | `/employees/{id}` | Update employee (Administrator) | JWT | 200 |
| PATCH | `/employees/{id}` | Partially update employee (Administrator) | JWT | 200 |
| DELETE | `/employees/{id}` | Delete employee (Administrator) | JWT | 200 |
| GET | `/employees/{id}/projects` | List projects assigned to an employee | JWT | 200 |

### Projects

Construction projects and employee project assignments

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| GET | `/projects` | List projects (scoped to assigned/managed projects for non-admins) | JWT | 200 |
| POST | `/projects` | Create project (Administrator or Project Manager) | JWT | 201 |
| GET | `/projects/{id}` | Get project by ID | JWT | 200 |
| PUT | `/projects/{id}` | Update project (Administrator or owning Project Manager) | JWT | 200 |
| PATCH | `/projects/{id}` | Partially update project (Administrator or owning Project Manager) | JWT | 200 |
| DELETE | `/projects/{id}` | Delete project (Administrator only) | JWT | 200 |
| GET | `/projects/{id}/assignments` | List project employee assignments | JWT | 200 |
| POST | `/projects/{id}/assignments` | Assign employee to project (Administrator or owning PM) | JWT | 201 |
| PATCH | `/projects/{id}/assignments/{employeeId}` | Update assignment role (Administrator or owning PM) | JWT | 200 |
| DELETE | `/projects/{id}/assignments/{employeeId}` | Unassign employee from project (Administrator or owning PM) | JWT | 200 |

### Milestones

Project milestone tracking

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| GET | `/projects/{projectId}/milestones` | List project milestones | JWT | 200 |
| POST | `/projects/{projectId}/milestones` | Create milestone (Administrator or owning PM) | JWT | 201 |
| GET | `/projects/{projectId}/milestones/{id}` | Get milestone by ID | JWT | 200 |
| PUT | `/projects/{projectId}/milestones/{id}` | Update milestone (Administrator or owning PM) | JWT | 200 |
| PATCH | `/projects/{projectId}/milestones/{id}` | Partially update milestone (Administrator or owning PM) | JWT | 200 |
| DELETE | `/projects/{projectId}/milestones/{id}` | Delete milestone (Administrator or owning PM) | JWT | 200 |

### Tasks

Project tasks and status updates

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| GET | `/projects/{projectId}/tasks` | List project tasks (scoped by role and assignment) | JWT | 200 |
| POST | `/projects/{projectId}/tasks` | Create task (Administrator or owning PM) | JWT | 201 |
| GET | `/projects/{projectId}/tasks/{id}` | Get task by ID | JWT | 200 |
| PUT | `/projects/{projectId}/tasks/{id}` | Update task (Admin/owning PM full update; assignee status-only) | JWT | 200 |
| PATCH | `/projects/{projectId}/tasks/{id}` | Partially update task (Admin/owning PM full update; assignee status-only) | JWT | 200 |
| DELETE | `/projects/{projectId}/tasks/{id}` | Delete task (Administrator or owning PM) | JWT | 200 |

### Attendance

Workforce project attendance logs

| Method | Endpoint | Description | Auth | Success |
|---|---|---|---|---|
| GET | `/projects/{projectId}/attendance` | List project attendance (scoped to own records for workers) | JWT | 200 |
| POST | `/projects/{projectId}/attendance` | Log attendance (workers self-only on assigned projects) | JWT | 201 |
| GET | `/projects/{projectId}/attendance/{id}` | Get attendance record by ID | JWT | 200 |
| PUT | `/projects/{projectId}/attendance/{id}` | Update attendance record | JWT | 200 |
| PATCH | `/projects/{projectId}/attendance/{id}` | Partially update attendance record | JWT | 200 |
| DELETE | `/projects/{projectId}/attendance/{id}` | Delete attendance record (Administrator or owning PM) | JWT | 200 |

## Common response codes

- `200` - request completed successfully.
- `201` - resource created.
- `400` - invalid input or validation failure.
- `401` - missing, invalid, expired, or revoked JWT.
- `403` - insufficient permissions, role, or ownership.
- `404` - resource not found.
- `409` - conflicting state or duplicate resource.
- `429` - rate limit exceeded.
- `503` - database health check unavailable.

For request fields, response schemas, and examples, use the OpenAPI JSON or Swagger UI when running the staging backend, or inspect the linked machine-readable specification.
