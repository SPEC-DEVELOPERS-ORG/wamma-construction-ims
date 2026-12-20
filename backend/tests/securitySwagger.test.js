import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import app from "../src/app.js";
import { ROLES } from "../src/constants/roles.js";
import { createRateLimiter } from "../src/middleware/rateLimit.js";
import {
  createRequireActiveUser,
  protect,
} from "../src/middleware/authMiddleware.js";
import {
  validateAdminCreateUser,
  validateAdminUpdateRole,
  validateAdminUpdateStatus,
  validateRegister,
} from "../src/middleware/validateAuth.js";
import {
  createAuthService,
  generateAccessToken,
} from "../src/services/authService.js";
import { resetSecurityState } from "../src/utils/tokenRevocation.js";

process.env.JWT_SECRET = "test_secret_key_for_unit_tests_only";
process.env.JWT_EXPIRES_IN = "15m";

function createMockRes() {
  return {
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
}

function runMiddleware(mw, req) {
  return new Promise((resolve) => {
    const res = createMockRes();
    mw(req, res, (err) => {
      resolve({ err: err || null, res, nextCalled: !err });
    });
    queueMicrotask(() => {
      if (res.body !== null) {
        resolve({ err: null, res, nextCalled: false });
      }
    });
  });
}

// ---------------------------------------------------------------------------
// 1. Swagger / OpenAPI Documentation
// ---------------------------------------------------------------------------
test("Swagger OpenAPI JSON and Swagger UI are served cleanly", async () => {
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    const jsonRes = await fetch(`${baseUrl}/docs.json`);
    assert.equal(jsonRes.status, 200);
    const spec = await jsonRes.json();
    assert.equal(spec.openapi, "3.0.3");
    assert.ok(spec.components.securitySchemes.bearerAuth);
    assert.ok(spec.paths["/auth/login"]);
    assert.ok(spec.paths["/auth/users"]);
    assert.ok(spec.paths["/projects"]);
    assert.ok(spec.paths["/projects/{projectId}/milestones"]);
    assert.ok(spec.paths["/projects/{projectId}/tasks"]);
    assert.ok(spec.paths["/projects/{projectId}/attendance"]);

    const uiRes = await fetch(`${baseUrl}/docs/`);
    assert.equal(uiRes.status, 200);
    const html = await uiRes.text();
    assert.equal(html.toLowerCase().includes("swagger"), true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// ---------------------------------------------------------------------------
// 2. Rate Limiting
// ---------------------------------------------------------------------------
test("createRateLimiter blocks requests exceeding max with 429 JSON envelope", async () => {
  const miniApp = express();
  miniApp.use(
    "/limited",
    createRateLimiter({
      windowMs: 60_000,
      max: 2,
      message: "Too many test calls.",
    }),
    (req, res) => res.json({ success: true }),
  );

  const server = miniApp.listen(0);
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/limited`;

  try {
    const r1 = await fetch(url);
    assert.equal(r1.status, 200);
    assert.ok(r1.headers.get("ratelimit"));

    const r2 = await fetch(url);
    assert.equal(r2.status, 200);

    const r3 = await fetch(url);
    assert.equal(r3.status, 429);
    const body = await r3.json();
    assert.equal(body.success, false);
    assert.equal(body.message, "Too many test calls.");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// ---------------------------------------------------------------------------
// 3. Password Complexity & Admin Validators
// ---------------------------------------------------------------------------
test("Password complexity and admin user validators reject weak or invalid input", async () => {
  const weakPass = await runMiddleware(validateRegister, {
    body: {
      fullName: "Abebe Kebede",
      email: "abebe@wamma.com",
      password: "alllowercase",
    },
  });
  assert.equal(weakPass.err.status, 400);

  const noDigitPass = await runMiddleware(validateRegister, {
    body: {
      fullName: "Abebe Kebede",
      email: "abebe@wamma.com",
      password: "NoDigitsHere",
    },
  });
  assert.equal(noDigitPass.err.status, 400);

  const badAdminRole = await runMiddleware(validateAdminUpdateRole, {
    body: { role: "super_root" },
  });
  assert.equal(badAdminRole.err.status, 400);

  const badAdminStatus = await runMiddleware(validateAdminUpdateStatus, {
    body: { isActive: "yes" },
  });
  assert.equal(badAdminStatus.err.status, 400);

  const goodAdminReq = {
    body: {
      fullName: "Hanna Tesfaye",
      email: "Hanna@Wamma.com",
      password: "StrongPass123",
      role: "project_manager",
    },
  };
  const goodAdmin = await runMiddleware(validateAdminCreateUser, goodAdminReq);
  assert.equal(goodAdmin.nextCalled, true);
  assert.equal(goodAdminReq.validatedBody.roleName, ROLES.PROJECT_MANAGER);
  assert.equal(goodAdminReq.validatedBody.email, "hanna@wamma.com");
});

// ---------------------------------------------------------------------------
// 4. Token Revocation, Session Invalidation, Lockout & Live DB Verification
// ---------------------------------------------------------------------------
test("logout revokes JWT, password change invalidates prior tokens, and failed logins lock out", async () => {
  resetSecurityState();

  const passwordHash = await bcrypt.hash("CorrectPass123", 10);
  const authService = createAuthService({
    userModel: {
      findUserByEmail: async () => ({
        id: 21,
        role_id: 4,
        role_name: ROLES.WORKER,
        full_name: "Worker One",
        email: "worker1@wamma.com",
        password_hash: passwordHash,
        is_active: 1,
      }),
      findUserCredentialsById: async () => ({
        id: 21,
        password_hash: passwordHash,
        is_active: 1,
      }),
      updatePasswordHash: async () => true,
      updateLastLogin: async () => {},
      isSystemAdmin: async () => false,
      findActiveMembershipsByUserId: async () => [],
    },
  });

  // Token revocation on logout
  const loginRes = await authService.loginUser({
    email: "worker1@wamma.com",
    password: "CorrectPass123",
  });
  const decoded = jwt.decode(loginRes.accessToken);
  authService.logoutUser({ jti: decoded.jti, exp: decoded.exp });

  const revokedCheck = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${loginRes.accessToken}` },
  });
  assert.equal(revokedCheck.res.statusCode, 401);

  // Password change bumps token version and invalidates prior tokens
  const loginRes2 = await authService.loginUser({
    email: "worker1@wamma.com",
    password: "CorrectPass123",
  });
  await authService.changeUserPassword(21, {
    currentPassword: "CorrectPass123",
    newPassword: "NewPassword456",
  });

  const staleCheck = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${loginRes2.accessToken}` },
  });
  assert.equal(staleCheck.res.statusCode, 401);

  const freshToken = generateAccessToken({
    userId: 21,
    role: ROLES.WORKER,
    roleId: 4,
  });
  const freshCheck = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${freshToken}` },
  });
  assert.equal(freshCheck.nextCalled, true);

  // Account lockout after 5 failed login attempts
  for (let i = 0; i < 5; i += 1) {
    await assert.rejects(
      () =>
        authService.loginUser({
          email: "brute@wamma.com",
          password: "WrongPassword1",
        }),
      (err) => err.status === 401,
    );
  }
  await assert.rejects(
    () =>
      authService.loginUser({
        email: "brute@wamma.com",
        password: "WrongPassword1",
      }),
    (err) => err.status === 429,
  );

  resetSecurityState();
});

test("requireActiveUser verifies live DB status and rejects deactivated or role-changed accounts", async () => {
  let dbUser = {
    id: 1,
    role_id: 1,
    role_name: ROLES.ADMINISTRATOR,
    is_active: 1,
  };
  let isSysAdmin = true;

  const requireActive = createRequireActiveUser({
    findUserById: async () => dbUser,
    isSystemAdmin: async () => isSysAdmin,
  });

  const okReq = {
    user: { id: "1", role: ROLES.ADMINISTRATOR, isSystemAdmin: false },
  };
  const ok = await runMiddleware(requireActive, okReq);
  assert.equal(ok.nextCalled, true);
  assert.equal(okReq.user.isSystemAdmin, true);

  // Role changed in DB -> reject stale admin token
  dbUser = { ...dbUser, role_name: ROLES.WORKER, role_id: 4 };
  const roleChanged = await runMiddleware(requireActive, {
    user: { id: "1", role: ROLES.ADMINISTRATOR },
  });
  assert.equal(roleChanged.res.statusCode, 401);

  // Deactivated in DB -> reject
  dbUser = { ...dbUser, role_name: ROLES.ADMINISTRATOR, is_active: 0 };
  const inactive = await runMiddleware(requireActive, {
    user: { id: "1", role: ROLES.ADMINISTRATOR },
  });
  assert.equal(inactive.res.statusCode, 401);
});

// ---------------------------------------------------------------------------
// 5. Admin User Management & Self-Protection Rules
// ---------------------------------------------------------------------------
test("Admin user endpoints enforce self-protection and invalidate target user tokens", async () => {
  resetSecurityState();

  const users = new Map([
    [
      1,
      {
        id: 1,
        role_id: 1,
        role_name: ROLES.ADMINISTRATOR,
        full_name: "System Admin",
        email: "admin@wamma.com",
        is_active: 1,
      },
    ],
    [
      2,
      {
        id: 2,
        role_id: 4,
        role_name: ROLES.WORKER,
        full_name: "Target User",
        email: "target@wamma.com",
        is_active: 1,
      },
    ],
  ]);

  const authService = createAuthService({
    userModel: {
      findUserByEmail: async () => null,
      findUserById: async (id) => users.get(Number(id)) || null,
      createUser: async ({ roleId, fullName, email }) => {
        users.set(3, {
          id: 3,
          role_id: roleId,
          role_name: ROLES.PROJECT_MANAGER,
          full_name: fullName,
          email,
          is_active: 1,
        });
        return 3;
      },
      updateUserRole: async (id, roleId) => {
        const u = users.get(Number(id));
        u.role_id = roleId;
        u.role_name = ROLES.ENGINEER;
        return true;
      },
      updateUserStatus: async (id, isActive) => {
        users.get(Number(id)).is_active = isActive ? 1 : 0;
        return true;
      },
    },
    roleModel: {
      findRoleByName: async (name) => ({ id: name === ROLES.ENGINEER ? 3 : 2, name }),
    },
  });

  const created = await authService.createUserByAdmin({
    fullName: "New PM",
    email: "pm@wamma.com",
    password: "StrongPassword1",
    roleName: ROLES.PROJECT_MANAGER,
  });
  assert.equal(created.role, ROLES.PROJECT_MANAGER);

  // Admin cannot demote or deactivate self
  await assert.rejects(
    () => authService.updateUserRoleByAdmin(1, 1, ROLES.WORKER),
    (err) => err.status === 403,
  );
  await assert.rejects(
    () => authService.updateUserStatusByAdmin(1, 1, false),
    (err) => err.status === 403,
  );

  // Updating target user role or deactivating invalidates target user's old JWT
  const targetOldToken = generateAccessToken({
    userId: 2,
    role: ROLES.WORKER,
    roleId: 4,
  });
  await authService.updateUserRoleByAdmin(1, 2, ROLES.ENGINEER);

  const checkOldAfterRoleChange = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${targetOldToken}` },
  });
  assert.equal(checkOldAfterRoleChange.res.statusCode, 401);

  const targetSecondToken = generateAccessToken({
    userId: 2,
    role: ROLES.ENGINEER,
    roleId: 3,
  });
  await authService.updateUserStatusByAdmin(1, 2, false);
  const checkAfterDeactivate = await runMiddleware(protect, {
    headers: { authorization: `Bearer ${targetSecondToken}` },
  });
  assert.equal(checkAfterDeactivate.res.statusCode, 401);

  // Admin HTTP routes reject unauthenticated access
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/users`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  resetSecurityState();
});
