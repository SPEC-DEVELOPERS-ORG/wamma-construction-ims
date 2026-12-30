import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";

import {
  DEFAULT_SELF_REGISTER_ROLE,
  ROLES,
  getPermissionsForRole,
  hasPermission,
} from "../src/constants/roles.js";
import {
  protect,
  requireCompany,
  createRequireCompany,
  requireRole,
  requirePermission,
} from "../src/middleware/authMiddleware.js";
import {
  validateRegister,
  validateLogin,
  validateChangePassword,
} from "../src/middleware/validateAuth.js";
import {
  createAuthService,
  generateAccessToken,
} from "../src/services/authService.js";

import app from "../src/app.js";

process.env.JWT_SECRET = "test_secret_key_for_unit_tests_only";
process.env.JWT_EXPIRES_IN = "15m";

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

function runMiddleware(mw, req) {
  return new Promise((resolve) => {
    const res = createMockRes();
    mw(req, res, (err) => {
      resolve({ err: err || null, res, nextCalled: !err });
    });
    // Handle middleware that sends response directly without calling next()
    queueMicrotask(() => {
      if (res.body !== null) {
        resolve({ err: null, res, nextCalled: false });
      }
    });
  });
}

// ---------------------------------------------------------------------------
// 1. RBAC Roles & Permissions Matrix Tests
// ---------------------------------------------------------------------------
test("RBAC matrix grants expected permissions per core role", () => {
  assert.equal(hasPermission(ROLES.ADMINISTRATOR, "users:manage"), true);
  assert.equal(hasPermission(ROLES.ADMINISTRATOR, "anything:custom"), true);

  assert.equal(hasPermission(ROLES.PROJECT_MANAGER, "projects:manage"), true);
  assert.equal(hasPermission(ROLES.PROJECT_MANAGER, "requests:approve"), true);
  assert.equal(hasPermission(ROLES.PROJECT_MANAGER, "users:manage"), false);

  assert.equal(hasPermission(ROLES.ENGINEER, "requests:submit"), true);
  assert.equal(hasPermission(ROLES.ENGINEER, "documents:upload"), true);
  assert.equal(hasPermission(ROLES.ENGINEER, "requests:approve"), false);
  assert.equal(hasPermission(ROLES.ENGINEER, "finance:read"), false);

  assert.equal(hasPermission(ROLES.WORKER, "attendance:submit"), true);
  assert.equal(hasPermission(ROLES.WORKER, "projects:manage"), false);
  assert.equal(hasPermission(ROLES.WORKER, "reports:read"), false);

  assert.deepEqual(getPermissionsForRole("unknown_role"), []);
  assert.equal(hasPermission(null, "profile:read"), false);
});

// ---------------------------------------------------------------------------
// 2. Auth & RBAC Middleware Tests
// ---------------------------------------------------------------------------
test("protect rejects missing or invalid Bearer tokens and accepts valid JWT", async () => {
  const missing = await runMiddleware(protect, { headers: {} });
  assert.equal(missing.nextCalled, false);
  assert.equal(missing.res.statusCode, 401);

  const invalid = await runMiddleware(protect, {
    headers: { authorization: "Bearer invalid.token.here" },
  });
  assert.equal(invalid.nextCalled, false);
  assert.equal(invalid.res.statusCode, 401);

  const token = generateAccessToken({
    userId: 7,
    role: ROLES.ENGINEER,
    roleId: 3,
    companyId: 99,
  });

  const req = { headers: { authorization: `Bearer ${token}` } };
  const valid = await runMiddleware(protect, req);
  assert.equal(valid.nextCalled, true);
  assert.equal(req.user.id, "7");
  assert.equal(req.user.role, ROLES.ENGINEER);
  assert.equal(req.user.roleId, 3);
  assert.equal(req.user.companyId, "99");
});

test("requireCompany, requireRole, and requirePermission enforce authorization", async () => {
  const noCompany = await runMiddleware(requireCompany, {
    user: { id: "1", companyId: null },
  });
  assert.equal(noCompany.res.statusCode, 403);

  const companyStatuses = { 4: "APPROVED", 9: "SUSPENDED", 10: "APPROVED" };
  const requireCompanyWithDb = createRequireCompany({
    findCompanyStatusById: async (id) =>
      companyStatuses[id]
        ? { id: Number(id), status: companyStatuses[id] }
        : null,
  });

  const withCompany = await runMiddleware(requireCompanyWithDb, {
    user: { id: "1", companyId: "4" },
  });
  assert.equal(withCompany.nextCalled, true);

  const suspended = await runMiddleware(requireCompanyWithDb, {
    user: { id: "1", companyId: "9" },
  });
  assert.equal(suspended.res.statusCode, 403);

  const otherCompany = await runMiddleware(requireCompanyWithDb, {
    user: { id: "1", companyId: "10" },
  });
  assert.equal(otherCompany.nextCalled, true);

  const roleDenied = await runMiddleware(
    requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
    { user: { role: ROLES.WORKER } },
  );
  assert.equal(roleDenied.res.statusCode, 403);

  const roleAllowed = await runMiddleware(
    requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
    { user: { role: "Project_Manager" } },
  );
  assert.equal(roleAllowed.nextCalled, true);

  const permDenied = await runMiddleware(
    requirePermission("requests:approve"),
    { user: { role: ROLES.ENGINEER } },
  );
  assert.equal(permDenied.res.statusCode, 403);

  const permAllowed = await runMiddleware(
    requirePermission("requests:approve"),
    { user: { role: ROLES.PROJECT_MANAGER } },
  );
  assert.equal(permAllowed.nextCalled, true);
});

// ---------------------------------------------------------------------------
// 3. Input Validation Middleware Tests
// ---------------------------------------------------------------------------
test("validateRegister normalizes input and blocks privilege escalation", async () => {
  const escalatedReq = {
    body: {
      fullName: "Bad Actor",
      email: "bad@wamma.com",
      password: "Password123",
      role: "administrator",
    },
  };
  const escalated = await runMiddleware(validateRegister, escalatedReq);
  assert.equal(escalated.err.status, 403);

  const shortPassReq = {
    body: {
      fullName: "Abebe Kebede",
      email: "abebe@wamma.com",
      password: "123",
    },
  };
  const shortPass = await runMiddleware(validateRegister, shortPassReq);
  assert.equal(shortPass.err.status, 400);

  const validReq = {
    body: {
      fullName: "  Abebe Kebede ",
      email: " ABEBE@Wamma.com ",
      password: "Password123",
      phone: " +251911000000 ",
    },
  };
  const valid = await runMiddleware(validateRegister, validReq);
  assert.equal(valid.nextCalled, true);
  assert.equal(validReq.validatedBody.fullName, "Abebe Kebede");
  assert.equal(validReq.validatedBody.email, "abebe@wamma.com");
  assert.equal(validReq.validatedBody.phone, "+251911000000");
});

test("validateLogin and validateChangePassword reject malformed payloads", async () => {
  const badLogin = await runMiddleware(validateLogin, {
    body: { email: "invalid-email", password: "Password123" },
  });
  assert.equal(badLogin.err.status, 400);

  const samePass = await runMiddleware(validateChangePassword, {
    body: { currentPassword: "Password123", newPassword: "Password123" },
  });
  assert.equal(samePass.err.status, 400);
});

// ---------------------------------------------------------------------------
// 4. Auth Service Unit Tests (with mocked models & DB)
// ---------------------------------------------------------------------------
test("registerUser creates worker user, hashes password, and returns JWT", async () => {
  let savedPayload = null;
  const authService = createAuthService({
    userModel: {
      findUserByEmail: async () => null,
      createUser: async (payload) => {
        savedPayload = payload;
        return 101;
      },
      findUserById: async (id) => ({
        id,
        role_id: 4,
        role_name: ROLES.WORKER,
        full_name: savedPayload.fullName,
        email: savedPayload.email,
        phone: savedPayload.phone,
        is_active: 1,
        created_at: new Date("2026-12-12T00:00:00Z"),
      }),
    },
    roleModel: {
      findRoleByName: async (name) => ({ id: 4, name }),
    },
  });

  const result = await authService.registerUser({
    fullName: "Selamawit Bekele",
    email: "selam@wamma.com",
    password: "SecurePassword1",
    phone: "+251911112233",
  });

  assert.equal(result.user.id, 101);
  assert.equal(result.user.role, ROLES.WORKER);
  assert.equal("password_hash" in result.user, false);
  assert.notEqual(savedPayload.passwordHash, "SecurePassword1");
  assert.equal(
    await bcrypt.compare("SecurePassword1", savedPayload.passwordHash),
    true,
  );

  const decoded = jwt.verify(result.accessToken, process.env.JWT_SECRET);
  assert.equal(decoded.sub, "101");
  assert.equal(decoded.role, ROLES.WORKER);
});

test("registerUser throws 409 when email already exists", async () => {
  const authService = createAuthService({
    userModel: {
      findUserByEmail: async () => ({ id: 1, email: "dup@wamma.com" }),
    },
  });

  await assert.rejects(
    () =>
      authService.registerUser({
        fullName: "Dup User",
        email: "dup@wamma.com",
        password: "SecurePassword1",
      }),
    (err) => err.status === 409,
  );
});

test("loginUser verifies credentials, blocks inactive users, and handles workspaces", async () => {
  const passwordHash = await bcrypt.hash("CorrectPass123", 10);

  const authService = createAuthService({
    userModel: {
      findUserByEmail: async (email) => {
        if (email === "inactive@wamma.com") {
          return {
            id: 2,
            role_id: 4,
            role_name: ROLES.WORKER,
            full_name: "Inactive User",
            email,
            password_hash: passwordHash,
            is_active: 0,
          };
        }
        if (email === "pm@wamma.com") {
          return {
            id: 3,
            role_id: 2,
            role_name: ROLES.PROJECT_MANAGER,
            full_name: "Dawit Tadesse",
            email,
            password_hash: passwordHash,
            is_active: 1,
          };
        }
        return null;
      },
      isSystemAdmin: async () => false,
      findActiveMembershipsByUserId: async () => [],
    },
  });

  await assert.rejects(
    () => authService.loginUser({ email: "pm@wamma.com", password: "Wrong" }),
    (err) => err.status === 401,
  );

  await assert.rejects(
    () =>
      authService.loginUser({
        email: "inactive@wamma.com",
        password: "CorrectPass123",
      }),
    (err) => err.status === 403,
  );

  const loginResult = await authService.loginUser({
    email: "pm@wamma.com",
    password: "CorrectPass123",
  });
  assert.equal(loginResult.user.role, ROLES.PROJECT_MANAGER);
  assert.equal(loginResult.requiresCompanySelection, false);
  assert.ok(loginResult.accessToken);
});

test("changeUserPassword verifies current password and updates hash", async () => {
  const oldHash = await bcrypt.hash("OldPassword123", 10);
  let updatedHash = null;

  const authService = createAuthService({
    userModel: {
      findUserCredentialsById: async () => ({
        id: 5,
        password_hash: oldHash,
        is_active: 1,
      }),
      updatePasswordHash: async (id, hash) => {
        updatedHash = hash;
        return true;
      },
    },
  });

  await assert.rejects(
    () =>
      authService.changeUserPassword(5, {
        currentPassword: "WrongPassword",
        newPassword: "NewPassword123",
      }),
    (err) => err.status === 401,
  );

  await authService.changeUserPassword(5, {
    currentPassword: "OldPassword123",
    newPassword: "NewPassword123",
  });
  assert.equal(await bcrypt.compare("NewPassword123", updatedHash), true);
});

test("selectCompanyWorkspace and acceptCompanyInvitation work transactionally", async () => {
  let committed = false;
  let rolledBack = false;
  let released = false;

  const mockConnection = {
    beginTransaction: async () => {},
    commit: async () => {
      committed = true;
    },
    rollback: async () => {
      rolledBack = true;
    },
    release: () => {
      released = true;
    },
  };

  const rawToken = "invite-secret-token";
  const expectedHash = crypto.createHash("sha256").update(rawToken).digest("hex");

  const authService = createAuthService({
    db: {
      getConnection: async () => mockConnection,
    },
    userModel: {
      findActiveMembershipForCompany: async (userId, companyId) =>
        companyId === 10
          ? {
              company_id: 10,
              company_name: "Wamma Construction PLC",
              role_id: 3,
              role_name: ROLES.ENGINEER,
              project_id: null,
            }
          : null,
      findUserByEmail: async () => null,
      createUser: async ({ roleId }) => {
        assert.equal(roleId, 8);
        return 88;
      },
    },
    roleModel: {
      findRoleById: async (id) =>
        id === 3 ? { id: 3, name: ROLES.ENGINEER } : null,
      findRoleByName: async (name) =>
        name === DEFAULT_SELF_REGISTER_ROLE
          ? { id: 8, name: DEFAULT_SELF_REGISTER_ROLE }
          : null,
    },
    invitationModel: {
      findInvitationByTokenHashForUpdate: async (hash) =>
        hash === expectedHash
          ? {
              id: 1,
              company_id: 10,
              email: "engineer@wamma.com",
              role_id: 3,
              status: "PENDING",
              expires_at: new Date(Date.now() + 3600_000).toISOString(),
            }
          : null,
      createCompanyMembership: async () => {},
      markInvitationAccepted: async () => {},
    },
  });

  await assert.rejects(
    () => authService.selectCompanyWorkspace(88, 999),
    (err) => err.status === 403,
  );

  const selected = await authService.selectCompanyWorkspace(88, 10);
  const decoded = jwt.verify(selected.accessToken, process.env.JWT_SECRET);
  assert.equal(decoded.companyId, "10");
  assert.equal(decoded.role, ROLES.ENGINEER);

  await authService.acceptCompanyInvitation({
    token: rawToken,
    fullName: "Hanna Tesfaye",
    password: "StrongPassword123",
  });
  assert.equal(committed, true);
  assert.equal(rolledBack, false);
  assert.equal(released, true);
});

test("registerUser and listAvailableRoles auto-seed core roles when roles table is empty", async () => {
  let seeded = false;

  const authService = createAuthService({
    userModel: {
      findUserByEmail: async () => null,
      createUser: async () => 55,
      findUserById: async (id) => ({
        id,
        role_id: 4,
        role_name: ROLES.WORKER,
        full_name: "Auto Seeded",
        email: "seed@wamma.com",
        phone: null,
        is_active: 1,
        created_at: new Date(),
      }),
    },
    roleModel: {
      ensureCoreRolesSeeded: async () => {
        seeded = true;
      },
      findRoleByName: async (name) =>
        seeded ? { id: 4, name } : null,
      findAllRoles: async () =>
        seeded
          ? [
              { id: 1, name: ROLES.ADMINISTRATOR, description: "Admin" },
              { id: 4, name: ROLES.WORKER, description: "Worker" },
            ]
          : [],
    },
  });

  const reg = await authService.registerUser({
    fullName: "Auto Seeded",
    email: "seed@wamma.com",
    password: "Password123",
  });
  assert.equal(seeded, true);
  assert.equal(reg.user.role, ROLES.WORKER);

  const roles = await authService.listAvailableRoles();
  assert.equal(roles.length, 2);
  assert.deepEqual(roles[0].permissions, ["*"]);
});

test("Express app mounts merged /api/health and /api/auth routes cleanly", async () => {
  const server = app.listen(0);
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.success, true);

    const badRegisterRes = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "bad", password: "123" }),
    });
    assert.equal(badRegisterRes.status, 400);
    const badRegisterBody = await badRegisterRes.json();
    assert.equal(badRegisterBody.success, false);

    const escalatedRes = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Admin Escalation",
        email: "esc@wamma.com",
        password: "Password123",
        role: "administrator",
      }),
    });
    assert.equal(escalatedRes.status, 403);

    const meRes = await fetch(`${baseUrl}/auth/me`);
    assert.equal(meRes.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("listUsers validates role, isActive, and sort filters", async () => {
  let capturedQuery = null;
  const authService = createAuthService({
    userModel: {
      USER_SORT_FIELDS: { created_at: "u.created_at", full_name: "u.full_name" },
      findAllUsers: async (args) => {
        capturedQuery = args;
        return {
          items: [
            {
              id: 1,
              role_id: 1,
              role_name: ROLES.ADMINISTRATOR,
              full_name: "Admin",
              email: "admin@wamma.com",
              is_active: 1,
            },
          ],
          pagination: { total: 1, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPrevPage: false },
        };
      },
    },
  });

  await assert.rejects(
    () => authService.listUsers({ role: "superadmin" }),
    (err) => err.status === 400,
  );
  await assert.rejects(
    () => authService.listUsers({ isActive: "maybe" }),
    (err) => err.status === 400,
  );
  await assert.rejects(
    () => authService.listUsers({ sortBy: "password_hash" }),
    (err) => err.status === 400,
  );

  const res = await authService.listUsers({
    role: "Administrator",
    isActive: "true",
    search: " admin ",
    page: "1",
    limit: "10",
    sortBy: "full_name",
    sortOrder: "asc",
  });
  assert.equal(res.items.length, 1);
  assert.equal(capturedQuery.role, ROLES.ADMINISTRATOR);
  assert.equal(capturedQuery.isActive, true);
  assert.equal(capturedQuery.search, "admin");
  assert.equal(capturedQuery.sortColumn, "u.full_name");
  assert.equal(capturedQuery.sortOrder, "ASC");
});

test("acceptCompanyInvitation rolls back on expired, inactive user, or duplicate membership", async () => {
  let rollbacks = 0;
  let releases = 0;
  const mockConnection = {
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {
      rollbacks += 1;
    },
    release: () => {
      releases += 1;
    },
  };

  let scenario = "expired";
  const authService = createAuthService({
    db: { getConnection: async () => mockConnection },
    userModel: {
      findUserByEmail: async () =>
        scenario === "inactive_user"
          ? { id: 9, email: "x@wamma.com", is_active: 0 }
          : { id: 9, email: "x@wamma.com", is_active: 1 },
    },
    roleModel: {
      findRoleById: async () => ({ id: 3, name: ROLES.ENGINEER }),
    },
    invitationModel: {
      findInvitationByTokenHashForUpdate: async () => ({
        id: 1,
        company_id: 2,
        email: "x@wamma.com",
        role_id: 3,
        status: "PENDING",
        expires_at:
          scenario === "expired"
            ? new Date(Date.now() - 60_000).toISOString()
            : new Date(Date.now() + 60_000).toISOString(),
      }),
      createCompanyMembership: async () => {
        if (scenario === "dup_member") {
          const err = new Error("dup");
          err.code = "ER_DUP_ENTRY";
          throw err;
        }
      },
      markInvitationAccepted: async () => {},
    },
  });

  await assert.rejects(
    () =>
      authService.acceptCompanyInvitation({
        token: "tok",
        fullName: "Test User",
        password: "Password123",
      }),
    (err) => err.status === 400,
  );

  scenario = "inactive_user";
  await assert.rejects(
    () =>
      authService.acceptCompanyInvitation({
        token: "tok",
        fullName: "Test User",
        password: "Password123",
      }),
    (err) => err.status === 403,
  );

  scenario = "dup_member";
  await assert.rejects(
    () =>
      authService.acceptCompanyInvitation({
        token: "tok",
        fullName: "Test User",
        password: "Password123",
      }),
    (err) => err.status === 409,
  );

  assert.equal(rollbacks, 3);
  assert.equal(releases, 3);
});
