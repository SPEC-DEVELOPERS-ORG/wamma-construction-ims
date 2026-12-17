# Wamma Construction Integrated Management System (WCIMS)
## Authentication API Contract

**Base URL:** `http://localhost:5000/api/auth`  
**Content-Type:** `application/json`  
**Authentication Scheme:** `Authorization: Bearer <accessToken>` (JWT)  
**Branch:** `feature/backend-auth-foundation`

---

## 1. Standard Response Envelopes

All endpoints follow the centralized backend convention (`success`, `message`, optional payload).

### Success Response
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {}
}
```

### Error Response
```json
{
  "success": false,
  "message": "Human-readable error description"
}
```

### Standard HTTP Status Codes
| Status | Meaning | When Returned |
|---|---|---|
| `200 OK` | Request succeeded | Login, profile fetch, password update, logout, company selection, roles list |
| `201 Created` | Resource created | User registration, invitation acceptance |
| `400 Bad Request` | Validation error | Missing required fields, invalid email format, password < 8 chars, invalid invitation |
| `401 Unauthorized` | Authentication failed | Wrong email/password, missing/invalid/expired JWT, unavailable account |
| `403 Forbidden` | Authorization denied | Inactive account (`is_active = 0`), missing role/permission, disallowed self-role escalation, no company selected |
| `409 Conflict` | Duplicate resource | Email already registered (`users.email` unique constraint) |
| `500 Internal Server Error` | Unhandled server error | Missing `JWT_SECRET` or unexpected database failure |

---

## 2. Core Authentication Endpoints (Week 1 Scope)

### 2.1 Register User
Creates a new active user account with the default `worker` role. Public registration rejects attempts to self-assign elevated roles (`administrator`, `project_manager`, `engineer`).

- **Endpoint:** `POST /api/auth/register`
- **Access:** Public

**Request Body:**
```json
{
  "fullName": "Abebe Kebede",
  "email": "abebe.kebede@wamma.com",
  "password": "StrongPassword123",
  "phone": "+251911223344"
}
```
| Field | Type | Required | Rules |
|---|---|---|---|
| `fullName` | string | Yes | 2–120 characters, trimmed (also accepts `name` alias for compatibility) |
| `email` | string | Yes | Valid email format, max 150 chars, normalized to lowercase |
| `password` | string | Yes | Minimum 8 characters, max 128 characters |
| `phone` | string | No | Optional, max 30 characters |

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Registration successful.",
  "data": {
    "accessToken": "<jwt-token>",
    "user": {
      "id": 12,
      "fullName": "Abebe Kebede",
      "email": "abebe.kebede@wamma.com",
      "phone": "+251911223344",
      "role": "worker",
      "roleId": 4,
      "isActive": true,
      "permissions": [
        "profile:read",
        "profile:update",
        "projects:read",
        "tasks:read",
        "tasks:update_status",
        "requests:submit",
        "requests:read",
        "attendance:submit",
        "inventory:read",
        "documents:read"
      ]
    }
  }
}
```
**Errors:** `400 Bad Request` (validation), `403 Forbidden` (attempting to specify privileged role), `409 Conflict` (email already exists).

---

### 2.2 Login
Authenticates a user by email and password and issues a JWT access token.

- **Endpoint:** `POST /api/auth/login`
- **Access:** Public

**Request Body:**
```json
{
  "email": "abebe.kebede@wamma.com",
  "password": "StrongPassword123"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "accessToken": "<jwt-token>",
    "tokenType": "Bearer",
    "expiresIn": "15m",
    "user": {
      "id": 12,
      "fullName": "Abebe Kebede",
      "email": "abebe.kebede@wamma.com",
      "phone": "+251911223344",
      "role": "worker",
      "roleId": 4,
      "isActive": true,
      "isSystemAdmin": false,
      "permissions": ["profile:read", "profile:update"]
    },
    "memberships": [],
    "requiresCompanySelection": false
  }
}
```
> **Note on Multi-Company Workspaces:** When the optional company workspace tables (`companies`, `company_memberships`, `system_admins`) are enabled in MySQL, `memberships` contains the user's approved active workspaces and `requiresCompanySelection` is `true` if `memberships.length > 0`.

**Errors:** `400 Bad Request` (missing fields), `401 Unauthorized` (wrong credentials), `403 Forbidden` (`is_active = 0`).

---

### 2.3 Get Current User Profile (`/me`)
Returns the currently authenticated user's profile, role, permissions, and active company context.

- **Endpoint:** `GET /api/auth/me`
- **Access:** Protected (`Authorization: Bearer <accessToken>`)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Authenticated user fetched successfully.",
  "data": {
    "user": {
      "id": 12,
      "fullName": "Abebe Kebede",
      "email": "abebe.kebede@wamma.com",
      "phone": "+251911223344",
      "role": "worker",
      "roleId": 4,
      "isActive": true,
      "lastLogin": "2026-12-12T04:15:00.000Z"
    },
    "isSystemAdmin": false,
    "activeCompanyId": null,
    "permissions": ["profile:read", "profile:update"],
    "memberships": []
  }
}
```
**Errors:** `401 Unauthorized` (missing/expired token or inactive/missing user).

---

### 2.4 Change Own Password
Allows an authenticated user to update their own password (`FR-05`).

- **Endpoint:** `PATCH /api/auth/me/password`
- **Access:** Protected (`Authorization: Bearer <accessToken>`)

**Request Body:**
```json
{
  "currentPassword": "StrongPassword123",
  "newPassword": "NewStrongPassword456"
}
```
| Field | Type | Required | Rules |
|---|---|---|---|
| `currentPassword` | string | Yes | Must match existing `password_hash` |
| `newPassword` | string | Yes | Minimum 8 characters, different from `currentPassword` |

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Password updated successfully."
}
```
**Errors:** `400 Bad Request` (validation or same password), `401 Unauthorized` (wrong `currentPassword`).

---

### 2.5 Logout
Ends the client session. With stateless JWTs, clients must discard the token immediately.

- **Endpoint:** `POST /api/auth/logout`
- **Access:** Protected (`Authorization: Bearer <accessToken>`)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Logged out. Please discard your access token."
}
```

---

### 2.6 List System Roles
Returns the defined roles and their permission mappings for UI display and administration.

- **Endpoint:** `GET /api/auth/roles`
- **Access:** Protected (`Authorization: Bearer <accessToken>`)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Roles fetched successfully.",
  "data": {
    "roles": [
      {
        "id": 1,
        "name": "administrator",
        "description": "Full system administration access",
        "permissions": ["*"]
      },
      {
        "id": 2,
        "name": "project_manager",
        "description": "Project oversight, budgeting, and approvals",
        "permissions": ["projects:manage", "tasks:manage", "requests:approve"]
      }
    ]
  }
}
```

---

## 3. Company Workspace Endpoints (Scaffolded for Phase 2 Integration)

These endpoints support the multi-company workspace extension (`companies`, `company_memberships`, `invitations`) once the workspace schema proposal is merged into `backend/database/schema.sql`.

### 3.1 Select Active Company Workspace
- **Endpoint:** `POST /api/auth/select-company`
- **Access:** Protected (`Authorization: Bearer <accessToken>`)
- **Request Body:** `{ "companyId": 3 }`
- **Response (`200 OK`):** Issues a new scoped JWT containing `companyId` and `role`, returning `{ success: true, message, data: { accessToken, activeCompany } }`.
- **Errors:** `400 Bad Request` (missing `companyId`), `403 Forbidden` (no active membership in approved company).

### 3.2 Accept Company Invitation
- **Endpoint:** `POST /api/auth/accept-invitation`
- **Access:** Public (requires valid invitation token)
- **Request Body:** `{ "token": "<invite-token>", "fullName": "Hanna Tesfaye", "password": "StrongPassword123" }`
- **Response (`201 Created`):** Creates user (or links existing user without overwriting password), inserts active `company_memberships` record, marks invitation `ACCEPTED`.
- **Errors:** `400 Bad Request` (invalid, expired, or already used invitation).

---

## 4. JWT Payload Structure

Signed with `HS256` using `process.env.JWT_SECRET`:

```json
{
  "sub": "12",
  "role": "worker",
  "roleId": 4,
  "companyId": null,
  "isSystemAdmin": false,
  "iat": 1797038691,
  "exp": 1797039591
}
```
> Server middleware verifies the signature on every protected call and attaches `req.user = { id, role, roleId, companyId, isSystemAdmin, permissions }`.
