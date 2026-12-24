import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ROLES } from "../src/constants/roles.js";
import {
  protect,
  requireSystemAdmin,
  requireAnyPermission,
} from "../src/middleware/authMiddleware.js";
import {
  validateRegister,
  validateSelectCompany,
} from "../src/middleware/validateAuth.js";
import {
  createAuthService,
  generateAccessToken,
} from "../src/services/authService.js";
import {
  parseCorsOrigins,
  validateStartupEnv,
} from "../src/config/env.js";
import { getSeedConfig, seedDatabase } from "../src/scripts/seed.js";
import { migrateAuthWorkspaceSchema } from "../src/scripts/migrate.js";
import app from "../src/app.js";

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

test("unified schema.sql includes auth & workspace tables", () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const schemaSql = fs.readFileSync(
    path.resolve(dir, "../database/schema.sql"),
    "utf8",
  );

  for (const table of [
    "CREATE TABLE IF NOT EXISTS `roles`",
    "CREATE TABLE IF NOT EXISTS `users`",
    "CREATE TABLE IF NOT EXISTS `system_admins`",
    "CREATE TABLE IF NOT EXISTS `companies`",
    "CREATE TABLE IF NOT EXISTS `company_memberships`",
    "CREATE TABLE IF NOT EXISTS `invitations`",
  ]) {
    assert.equal(schemaSql.includes(table), true, `Missing ${table}`);
  }
  assert.equal(schemaSql.includes("`last_login`"), true);
  assert.equal(schemaSql.includes("`employee_id`"), true);
  assert.equal(schemaSql.includes("`username`"), true);
});

test("requireSystemAdmin and requireAnyPermission enforce RBAC properly", async () => {
  const nonAdmin = await runMiddleware(requireSystemAdmin, {
    user: { id: "1", role: ROLES.ADMINISTRATOR, isSystemAdmin: false },
  });
  assert.equal(nonAdmin.res.statusCode, 403);

  const sysAdmin = await runMiddleware(requireSystemAdmin, {
    user: { id: "1", role: ROLES.ADMINISTRATOR, isSystemAdmin: true },
  });
  assert.equal(sysAdmin.nextCalled, true);

  const anyDenied = await runMiddleware(
    requireAnyPermission("finance:read", "requests:approve"),
    { user: { role: ROLES.WORKER } },
  );
  assert.equal(anyDenied.res.statusCode, 403);

  const anyAllowed = await runMiddleware(
    requireAnyPermission("finance:read", "requests:approve"),
    { user: { role: ROLES.PROJECT_MANAGER } },
  );
  assert.equal(anyAllowed.nextCalled, true);

  const token = generateAccessToken({
    userId: 1,
    role: ROLES.ADMINISTRATOR,
    roleId: 1,
    isSystemAdmin: true,
  });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const verified = await runMiddleware(protect, req);
  assert.equal(verified.nextCalled, true);
  assert.equal(req.user.isSystemAdmin, true);
  assert.deepEqual(req.user.permissions, ["*"]);
});

test("validateSelectCompany and validateRegister enforce strict types", async () => {
  const invalidCompany = await runMiddleware(validateSelectCompany, {
    body: { companyId: "abc" },
  });
  assert.equal(invalidCompany.err.status, 400);

  const zeroCompany = await runMiddleware(validateSelectCompany, {
    body: { companyId: 0 },
  });
  assert.equal(zeroCompany.err.status, 400);

  const validCompanyReq = { body: { companyId: "5" } };
  const validCompany = await runMiddleware(validateSelectCompany, validCompanyReq);
  assert.equal(validCompany.nextCalled, true);
  assert.equal(validCompanyReq.validatedBody.companyId, 5);

  const badPhone = await runMiddleware(validateRegister, {
    body: {
      fullName: "Abebe Kebede",
      email: "abebe@wamma.com",
      password: "Password123",
      phone: 911000000,
    },
  });
  assert.equal(badPhone.err.status, 400);
});

test("authService tracks last_login and resolves company-scoped /me permissions", async () => {
  const passwordHash = await bcrypt.hash("CorrectPass123", 10);
  let lastLoginUpdatedFor = null;

  const authService = createAuthService({
    userModel: {
      findUserByEmail: async () => ({
        id: 10,
        role_id: 4,
        role_name: ROLES.WORKER,
        full_name: "Abebe Kebede",
        email: "abebe@wamma.com",
        password_hash: passwordHash,
        is_active: 1,
        last_login: null,
      }),
      findUserById: async () => ({
        id: 10,
        role_id: 4,
        role_name: ROLES.WORKER,
        full_name: "Abebe Kebede",
        email: "abebe@wamma.com",
        is_active: 1,
        last_login: new Date("2026-12-17T10:00:00Z"),
      }),
      updateLastLogin: async (userId) => {
        lastLoginUpdatedFor = userId;
      },
      isSystemAdmin: async () => false,
      findActiveMembershipsByUserId: async () => [
        {
          company_id: 3,
          company_name: "Wamma Construction PLC",
          company_code: "WAMMA-HQ",
          role_id: 2,
          role_name: ROLES.PROJECT_MANAGER,
          project_id: null,
          membership_status: "ACTIVE",
        },
      ],
    },
  });

  const loginResult = await authService.loginUser({
    email: "abebe@wamma.com",
    password: "CorrectPass123",
  });
  assert.equal(lastLoginUpdatedFor, 10);
  assert.ok(loginResult.user.lastLogin);
  assert.equal(loginResult.requiresCompanySelection, true);

  const profile = await authService.getCurrentUserProfile(10, "3");
  assert.equal(profile.activeCompany.company_id, 3);
  assert.equal(profile.permissions.includes("projects:manage"), true);
});

test("env parsing normalizes CORS origins and validates production secrets", () => {
  assert.deepEqual(
    parseCorsOrigins(" http://localhost:5173/ , https://app.wamma.com/ "),
    ["http://localhost:5173", "https://app.wamma.com"],
  );

  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;
  try {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "short";
    assert.throws(() => validateStartupEnv({ warn: () => {} }), /32 characters/);

    process.env.JWT_SECRET = "a_very_secure_production_secret_over_32_chars";
    const cfg = validateStartupEnv({ warn: () => {} });
    assert.equal(cfg.isProduction, true);
  } finally {
    process.env.NODE_ENV = prevEnv;
    process.env.JWT_SECRET = prevSecret;
  }
});

test("CORS and RBAC middleware protect resource routes on the Express app", async () => {
  const server = app.listen(0);
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  try {
    const blockedCors = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "https://evil.example.com" },
    });
    assert.equal(blockedCors.status, 403);

    const allowedCors = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "http://localhost:5173" },
    });
    assert.equal(allowedCors.status, 200);
    assert.equal(
      allowedCors.headers.get("access-control-allow-origin"),
      "http://localhost:5173",
    );

    // Unauthenticated resource access is rejected with 401
    for (const endpoint of ["/departments", "/employees", "/projects"]) {
      const res = await fetch(`${baseUrl}${endpoint}`);
      assert.equal(res.status, 401, `${endpoint} should require authentication`);
    }

    // Worker cannot create projects or view employees list
    const workerToken = generateAccessToken({
      userId: 9,
      role: ROLES.WORKER,
      roleId: 4,
    });

    const workerEmployees = await fetch(`${baseUrl}/employees`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerEmployees.status, 403);

    const workerCreateProject = await fetch(`${baseUrl}/projects`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${workerToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ project_code: "P-1", name: "Test" }),
    });
    assert.equal(workerCreateProject.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("seedDatabase is idempotent across repeated runs and requires prod password", async () => {
  const state = {
    roles: [],
    users: [],
    systemAdmins: new Set(),
    companies: [],
    memberships: new Set(),
  };

  const mockConnection = {
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: async (sql, params = []) => {
      if (sql.includes("INSERT IGNORE INTO roles")) {
        const defaults = [
          "administrator",
          "project_manager",
          "department_manager",
          "procurement_officer",
          "storekeeper",
          "finance_officer",
          "engineer",
          "worker",
        ];
        for (const name of defaults) {
          if (!state.roles.some((r) => r.name === name)) {
            state.roles.push({
              id: state.roles.length + 1,
              name,
              description: name,
            });
          }
        }
        return [{ affectedRows: 4 }];
      }
      if (sql.includes("FROM roles")) {
        return [state.roles];
      }
      if (sql.includes("FROM users") && sql.includes("WHERE email = ?")) {
        const found = state.users.filter((u) => u.email === params[0]);
        return [found];
      }
      if (sql.includes("INSERT INTO users")) {
        const id = state.users.length + 1;
        state.users.push({
          id,
          role_id: params[0],
          full_name: params[1],
          username: params[2],
          email: params[3],
        });
        return [{ insertId: id }];
      }
      if (sql.includes("INSERT IGNORE INTO system_admins")) {
        state.systemAdmins.add(params[0]);
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("FROM companies") && sql.includes("WHERE code = ?")) {
        return [state.companies.filter((c) => c.code === params[0])];
      }
      if (sql.includes("INSERT INTO companies")) {
        const id = state.companies.length + 1;
        state.companies.push({ id, name: params[0], code: params[1] });
        return [{ insertId: id }];
      }
      if (sql.includes("INSERT IGNORE INTO company_memberships")) {
        const key = `${params[0]}:${params[1]}`;
        const isNew = !state.memberships.has(key);
        state.memberships.add(key);
        return [{ affectedRows: isNew ? 1 : 0 }];
      }
      return [[]];
    },
  };

  const mockDb = { getConnection: async () => mockConnection };

  const firstRun = await seedDatabase({
    db: mockDb,
    bcryptRounds: 4,
    logger: { log: () => {} },
  });
  assert.equal(firstRun.rolesSeeded, 8);
  assert.equal(firstRun.adminCreated, true);
  assert.equal(firstRun.companyCreated, true);
  assert.equal(firstRun.demoUsersCreated.length, 7);
  assert.equal(firstRun.membershipsCreated, 8);

  const secondRun = await seedDatabase({
    db: mockDb,
    bcryptRounds: 4,
    logger: { log: () => {} },
  });
  assert.equal(secondRun.adminCreated, false);
  assert.equal(secondRun.companyCreated, false);
  assert.equal(secondRun.demoUsersCreated.length, 0);
  assert.equal(secondRun.membershipsCreated, 0);

  const prevEnv = process.env.NODE_ENV;
  const prevPass = process.env.SEED_ADMIN_PASSWORD;
  try {
    process.env.NODE_ENV = "production";
    delete process.env.SEED_ADMIN_PASSWORD;
    assert.throws(() => getSeedConfig(), /SEED_ADMIN_PASSWORD/);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevPass !== undefined) process.env.SEED_ADMIN_PASSWORD = prevPass;
  }
});

test("migrateAuthWorkspaceSchema executes idempotent schema alignment", async () => {
  const executedSql = [];
  const mockConnection = {
    release: () => {},
    execute: async (sql) => {
      executedSql.push(sql);
      if (sql.includes("INFORMATION_SCHEMA")) {
        return [[]];
      }
      return [{ affectedRows: 1 }];
    },
  };

  await migrateAuthWorkspaceSchema({
    db: { getConnection: async () => mockConnection },
  });

  assert.equal(
    executedSql.some((s) => s.includes("CREATE TABLE IF NOT EXISTS system_admins")),
    true,
  );
  assert.equal(
    executedSql.some((s) => s.includes("CREATE TABLE IF NOT EXISTS companies")),
    true,
  );
  assert.equal(
    executedSql.some((s) =>
      s.includes("CREATE TABLE IF NOT EXISTS company_memberships"),
    ),
    true,
  );
  assert.equal(
    executedSql.some((s) => s.includes("CREATE TABLE IF NOT EXISTS invitations")),
    true,
  );
});
