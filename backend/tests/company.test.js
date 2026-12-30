import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import db from "../src/config/database.js";
import app from "../src/app.js";
import { createCompanyService, hashInvitationToken } from "../src/services/companyService.js";
import { createAuthService, generateAccessToken } from "../src/services/authService.js";
import { ROLES } from "../src/constants/roles.js";
import { openApiSpec } from "../src/docs/swagger.js";
import { parseUtcDatetime, toUtcDatetimeString } from "../src/utils/datetime.js";
import { companyAdminDoc } from "../src/docs/companyAdmin.swagger.js";

process.env.JWT_SECRET = "test_secret_key_for_unit_tests_only";
process.env.JWT_EXPIRES_IN = "15m";

function createEnv() {
  let companySeq = 10;
  let invitationSeq = 50;
  const companies = [];
  const invitations = [];
  const memberships = [];
  const roles = Object.values(ROLES).map((name, index) => ({
    id: index + 1,
    name,
    description: `${name} role`,
  }));

  const companyModel = {
    COMPANY_SORT_FIELDS: { created_at: "c.created_at", name: "c.name", code: "c.code", status: "c.status" },
    findAllCompanies: async ({ page = 1, limit = 20 } = {}) => ({
      items: companies,
      pagination: { total: companies.length, page, limit, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    }),
    findCompanyById: async (id) => companies.find((c) => c.id === Number(id)) || null,
    findCompanyByCode: async (code) =>
      companies.find((c) => c.code.toUpperCase() === String(code).toUpperCase()) || null,
    createCompany: async ({ name, code, status, createdBy }) => {
      const id = ++companySeq;
      companies.push({
        id,
        name,
        code,
        status,
        created_by: createdBy,
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
        active_members: 0,
        pending_invitations: 0,
      });
      return id;
    },
    updateCompanyStatus: async (id, status) => {
      const company = companies.find((c) => c.id === Number(id));
      if (!company) return false;
      company.status = status;
      return true;
    },
    lockCompanyById: async (id) =>
      companies.find((c) => c.id === Number(id)) || null,
    findActiveMembersByCompany: async (companyId) =>
      memberships.filter((m) => m.company_id === Number(companyId) && m.status === "ACTIVE"),
  };

  const invitationModel = {
    INVITATION_SORT_FIELDS: { created_at: "i.created_at", expires_at: "i.expires_at", email: "i.email", status: "i.status" },
    findAllInvitations: async ({ page = 1, limit = 20 } = {}) => ({
      items: invitations,
      pagination: { total: invitations.length, page, limit, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    }),
    findInvitationById: async (id) => invitations.find((i) => i.id === Number(id)) || null,
    findPendingInvitationByCompanyAndEmail: async (companyId, email) =>
      invitations.find(
        (i) =>
          i.company_id === Number(companyId) &&
          i.email.toLowerCase() === String(email).toLowerCase() &&
          i.status === "PENDING",
      ) || null,
    findActiveMembershipByCompanyAndEmail: async (companyId, email) =>
      memberships.find(
        (m) =>
          m.company_id === Number(companyId) &&
          m.email.toLowerCase() === String(email).toLowerCase() &&
          m.status === "ACTIVE",
      ) || null,
    createInvitation: async ({ companyId, email, roleId, tokenHash, expiresAt, invitedBy }) => {
      const id = ++invitationSeq;
      const company = companies.find((c) => c.id === Number(companyId));
      const role = roles.find((r) => r.id === Number(roleId));
      invitations.push({
        id,
        company_id: Number(companyId),
        company_name: company?.name,
        company_code: company?.code,
        email,
        role_id: Number(roleId),
        role_name: role?.name,
        token_hash: tokenHash,
        status: "PENDING",
        invited_by: invitedBy,
        expires_at: expiresAt,
        accepted_at: null,
        created_at: "2026-01-01 00:00:00",
      });
      return id;
    },
    revokeInvitation: async (id) => {
      const invitation = invitations.find((i) => i.id === Number(id));
      if (!invitation || invitation.status !== "PENDING") return false;
      invitation.status = "REVOKED";
      return true;
    },
    revokePendingInvitationsForCompany: async (companyId) => {
      let count = 0;
      for (const invitation of invitations) {
        if (invitation.company_id === Number(companyId) && invitation.status === "PENDING") {
          invitation.status = "REVOKED";
          count += 1;
        }
      }
      return count;
    },
  };

  const roleModel = {
    findAllRoles: async () => roles,
    ensureCoreRolesSeeded: async () => {},
    findRoleByName: async (name) =>
      roles.find((r) => r.name.toLowerCase() === String(name).trim().toLowerCase()) || null,
    findRoleById: async (id) =>
      roles.find((r) => r.id === Number(id)) || null,
  };

  const service = createCompanyService({
    companyModel,
    invitationModel,
    roleModel,
    transaction: async (cb) => cb({}),
  });

  return { service, companies, invitations, memberships, roles, invitationModel };
}

function createSqlStub({ companies, invitations, memberships, roles, users, systemAdmins }) {
  let companySeq = 100;
  let invitationSeq = 500;

  function query(sql, params = []) {
    const text = String(sql);
    if (text.includes("SELECT COUNT(*) AS total") && text.includes("FROM companies")) {
      return [[{ total: companies.length }], []];
    }
    if (text.includes("SELECT COUNT(*) AS total") && text.includes("FROM invitations")) {
      return [[{ total: invitations.length }], []];
    }
    if (text.includes("FROM companies c")) {
      if (text.includes("WHERE c.id = ?")) {
        const found = companies.find((c) => c.id === Number(params[0]));
        return [[found].filter(Boolean), []];
      }
      const limit = Number(params[params.length - 2]) || 20;
      const offset = Number(params[params.length - 1]) || 0;
      return [companies.slice(offset, offset + limit), []];
    }
    if (text.includes("FROM invitations i")) {
      if (text.includes("SELECT i.id, i.status, i.expires_at")) {
        const found = invitations.find(
          (i) =>
            i.company_id === Number(params[0]) &&
            i.email.toLowerCase() === String(params[1]).toLowerCase() &&
            i.status === "PENDING",
        );
        return [[found].filter(Boolean), []];
      }
      if (text.includes("WHERE i.id = ? LIMIT 1")) {
        const found = invitations.find((i) => i.id === Number(params[0]));
        return [[found].filter(Boolean), []];
      }
      const limit = Number(params[params.length - 2]) || 20;
      const offset = Number(params[params.length - 1]) || 0;
      return [invitations.slice(offset, offset + limit), []];
    }
    if (text.includes("FROM company_memberships cm")) {
      const found = memberships.find(
        (m) =>
          m.company_id === Number(params[0]) &&
          m.email.toLowerCase() === String(params[1]).toLowerCase() &&
          m.status === "ACTIVE",
      );
      return [[found].filter(Boolean), []];
    }
    return [[], []];
  }

  function execute(sql, params = []) {
    const text = String(sql);
    if (text.includes("FROM users u")) {
      const found = users.find((u) => u.id === Number(params[0]));
      return [[found].filter(Boolean), []];
    }
    if (text.includes("FROM system_admins")) {
      const rows = systemAdmins
        .filter((id) => id === Number(params[0]))
        .map((id) => ({ user_id: id }));
      return [rows, []];
    }
    if (text.includes("SELECT id, status FROM companies WHERE id = ?")) {
      const found = companies.find((c) => c.id === Number(params[0]));
      return [[found ? { id: found.id, status: found.status } : null].filter(Boolean), []];
    }
    if (text.includes("WHERE UPPER(code) = UPPER(?)")) {
      const found = companies.find(
        (c) => c.code.toUpperCase() === String(params[0]).toUpperCase(),
      );
      return [[found].filter(Boolean), []];
    }
    if (text.includes("INSERT INTO companies")) {
      const [name, code, status, createdBy] = params;
      const id = ++companySeq;
      companies.push({
        id,
        name,
        code,
        status,
        created_by: createdBy,
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-01 00:00:00",
        active_members: 0,
        pending_invitations: 0,
      });
      return [{ insertId: id, affectedRows: 1 }, []];
    }
    if (text.includes("UPDATE companies SET status = ?")) {
      const [status, id] = params;
      const company = companies.find((c) => c.id === Number(id));
      if (!company) return [{ affectedRows: 0 }, []];
      company.status = status;
      return [{ affectedRows: 1 }, []];
    }
    if (text.includes("FROM company_memberships cm")) {
      const found = memberships.find(
        (m) =>
          m.company_id === Number(params[0]) &&
          m.email.toLowerCase() === String(params[1]).toLowerCase() &&
          m.status === "ACTIVE",
      );
      return [[found].filter(Boolean), []];
    }
    if (text.includes("FROM roles")) {
      if (text.includes("WHERE LOWER(name) = LOWER(?)")) {
        const found = roles.find(
          (r) => r.name.toLowerCase() === String(params[0]).toLowerCase(),
        );
        return [[found].filter(Boolean), []];
      }
      return [roles, []];
    }
    if (text.includes("INSERT INTO invitations")) {
      const [companyId, email, roleId, tokenHash, invitedBy, expiresAt] = params;
      const id = ++invitationSeq;
      const company = companies.find((c) => c.id === Number(companyId));
      const role = roles.find((r) => r.id === Number(roleId));
      invitations.push({
        id,
        company_id: Number(companyId),
        company_name: company?.name,
        company_code: company?.code,
        email,
        role_id: Number(roleId),
        role_name: role?.name,
        token_hash: tokenHash,
        status: "PENDING",
        invited_by: invitedBy,
        expires_at: expiresAt,
        accepted_at: null,
        created_at: "2026-01-01 00:00:00",
      });
      return [{ insertId: id, affectedRows: 1 }, []];
    }
    if (text.includes("UPDATE invitations SET status = 'REVOKED'")) {
      const [first] = params;
      let affectedRows = 0;
      for (const invitation of invitations) {
        if (invitation.status !== "PENDING") continue;
        const matches = text.includes("WHERE id = ?")
          ? invitation.id === Number(first)
          : invitation.company_id === Number(first);
        if (matches) {
          invitation.status = "REVOKED";
          affectedRows += 1;
        }
      }
      return [{ affectedRows }, []];
    }
    return [[], []];
  }

  const connection = {
    query,
    execute,
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
  };

  return { query, execute, getConnection: async () => connection };
}

test("company create, approve, suspend, and pending invitation revocation", async () => {
  const { service, companies, invitations } = createEnv();

  const created = await service.createCompany(
    { name: "Wamma Construction", code: "wamma-01" },
    1,
  );
  assert.equal(created.status, "PENDING");
  assert.equal(created.code, "WAMMA-01");
  await assert.rejects(
    () => service.createCompany({ name: "Duplicate", code: "WAMMA-01" }, 1),
    (err) => err.status === 409,
  );

  await assert.rejects(
    () =>
      service.createInvitation(
        { email: "eng@wamma.com", roleName: ROLES.ENGINEER, company_id: created.id },
        1,
      ),
    (err) => err.status === 409,
  );

  const approved = await service.approveCompany(created.id);
  assert.equal(approved.status, "APPROVED");
  await assert.rejects(
    () => service.approveCompany(created.id),
    (err) => err.status === 409,
  );

  const { invitation, token } = await service.createInvitation(
    { email: "Eng@Wamma.com", roleName: ROLES.ENGINEER, company_id: created.id },
    1,
  );
  assert.equal(invitation.email, "eng@wamma.com");
  assert.equal(invitation.effective_status, "PENDING");
  assert.equal(invitations[0].token_hash, hashInvitationToken(token));
  assert.equal(invitations[0].token_hash.length, 64);

  await assert.rejects(
    () =>
      service.createInvitation(
        { email: "eng@wamma.com", roleName: ROLES.ENGINEER, company_id: created.id },
        1,
      ),
    (err) => err.status === 409,
  );

  const suspended = await service.suspendCompany(created.id);
  assert.equal(suspended.status, "SUSPENDED");
  assert.equal(invitations[0].status, "REVOKED");
  assert.equal(companies[0].status, "SUSPENDED");
});

test("invitation validation, expiry, duplicate membership, and revoke rules", async () => {
  const { service, memberships, invitations } = createEnv();
  const company = await service.createCompany({ name: "Wamma", code: "WAMMA" }, 1);
  await service.approveCompany(company.id);

  await assert.rejects(
    () => service.createInvitation({ email: "bad", roleName: ROLES.WORKER, company_id: company.id }, 1),
    (err) => err.status === 400,
  );
  await assert.rejects(
    () => service.createInvitation({ email: "a@b.com", roleName: "super_admin", company_id: company.id }, 1),
    (err) => err.status === 400,
  );
  await assert.rejects(
    () => service.createInvitation({ email: "a@b.com", roleName: ROLES.ADMINISTRATOR, company_id: company.id }, 1),
    (err) => err.status === 400,
  );
  await assert.rejects(
    () =>
      service.createInvitation(
        { email: "a@b.com", roleName: ROLES.WORKER, company_id: company.id, expiresInDays: 31 },
        1,
      ),
    (err) => err.status === 400,
  );

  const { invitation } = await service.createInvitation(
    { email: "worker@wamma.com", roleName: ROLES.WORKER, company_id: company.id, expiresInDays: 1 },
    1,
  );
  assert.equal(invitation.role_name, ROLES.WORKER);

  invitations[0].expires_at = "2020-01-01 00:00:00";
  const expired = await service.getInvitation(invitation.id);
  assert.equal(expired.effective_status, "EXPIRED");
  await assert.rejects(
    () => service.revokeInvitation(invitation.id),
    (err) => err.status === 409,
  );

  const fresh = await service.createInvitation(
    { email: "other@wamma.com", roleName: ROLES.ENGINEER, company_id: company.id },
    1,
  );
  const revoked = await service.revokeInvitation(fresh.invitation.id);
  assert.equal(revoked.status, "REVOKED");
  await assert.rejects(
    () => service.revokeInvitation(fresh.invitation.id),
    (err) => err.status === 409,
  );

  memberships.push({ id: 1, company_id: company.id, email: "member@wamma.com", status: "ACTIVE" });
  await assert.rejects(
    () =>
      service.createInvitation(
        { email: "member@wamma.com", roleName: ROLES.WORKER, company_id: company.id },
        1,
      ),
    (err) => err.status === 409,
  );
});

test("accepted invitation token hash is compatible with authService.acceptCompanyInvitation", async () => {
  const { service, invitations, invitationModel, roles } = createEnv();
  const company = await service.createCompany({ name: "Wamma", code: "WAMMA" }, 1);
  await service.approveCompany(company.id);
  const { invitation, token } = await service.createInvitation(
    { email: "newuser@wamma.com", roleName: ROLES.ENGINEER, company_id: company.id },
    1,
  );

  const expectedHash = createHash("sha256").update(token).digest("hex");
  assert.equal(invitations[0].token_hash, expectedHash);

  let accepted = false;
  const fakeConnection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
  };
  const authService = createAuthService({
    db: { getConnection: async () => fakeConnection },
    userModel: {
      findUserByEmail: async () => null,
      createUser: async ({ roleId }) => {
        assert.equal(roleId, roles.find((r) => r.name === ROLES.WORKER).id);
        return 77;
      },
      findUserById: async () => ({
        id: 77,
        role_id: roles.find((r) => r.name === ROLES.WORKER).id,
        role_name: ROLES.WORKER,
        is_active: 1,
        full_name: "New User",
        email: "newuser@wamma.com",
      }),
      isSystemAdmin: async () => false,
    },
    roleModel: {
      findRoleByName: async (name) => roles.find((r) => r.name === name) || null,
      findRoleById: async (id) => roles.find((r) => r.id === Number(id)) || null,
    },
    invitationModel: {
      findInvitationByTokenHashForUpdate: async (tokenHash) =>
        tokenHash === invitation.token_hash ? { ...invitation } : null,
      createCompanyMembership: async (payload) => {
        accepted =
          payload.userId === 77 &&
          payload.companyId === company.id &&
          payload.roleId === roles.find((r) => r.name === ROLES.ENGINEER).id;
      },
      markInvitationAccepted: async (id) => {
        assert.equal(id, invitation.id);
      },
    },
  });

  await authService.acceptCompanyInvitation({
    token,
    fullName: "New User",
    password: "StrongPass123",
  });
  assert.equal(accepted, true);
});

test("company admin HTTP endpoints enforce system admin guard and envelope", async () => {
  const { companies, invitations, memberships, roles } = createEnv();
  const users = [
    {
      id: 1,
      role_id: 1,
      role_name: ROLES.ADMINISTRATOR,
      is_active: 1,
      full_name: "System Admin",
      email: "sysadmin@wamma.com",
    },
    {
      id: 2,
      role_id: 1,
      role_name: ROLES.ADMINISTRATOR,
      is_active: 1,
      full_name: "Company Admin",
      email: "companyadmin@wamma.com",
    },
  ];
  const stub = createSqlStub({
    companies,
    invitations,
    memberships,
    roles,
    users,
    systemAdmins: [1],
  });
  const originalQuery = db.query;
  const originalExecute = db.execute;
  const originalGetConnection = db.getConnection;
  db.query = stub.query;
  db.execute = stub.execute;
  db.getConnection = stub.getConnection;

  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}/api`;

  try {
    const unauth = await fetch(`${base}/companies`);
    assert.equal(unauth.status, 401);
    assert.equal((await unauth.json()).success, false);

    const companyAdminToken = generateAccessToken({
      userId: 2,
      role: ROLES.ADMINISTRATOR,
      roleId: 1,
      isSystemAdmin: false,
    });
    const companyAdminHeaders = { Authorization: `Bearer ${companyAdminToken}` };
    const denied = await fetch(`${base}/companies`, { headers: companyAdminHeaders });
    assert.equal(denied.status, 403);
    assert.equal((await denied.json()).success, false);

    const sysAdminToken = generateAccessToken({
      userId: 1,
      role: ROLES.ADMINISTRATOR,
      roleId: 1,
      isSystemAdmin: true,
    });
    const headers = {
      Authorization: `Bearer ${sysAdminToken}`,
      "content-type": "application/json",
    };

    const badCreate = await fetch(`${base}/companies`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "X", code: "!!" }),
    });
    assert.equal(badCreate.status, 400);

    const adminInvite = await fetch(`${base}/companies/invitations`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        company_id: 11,
        email: "admin@wamma.com",
        roleName: ROLES.ADMINISTRATOR,
      }),
    });
    assert.equal(adminInvite.status, 400);

    const create = await fetch(`${base}/companies`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "Wamma", code: "WAMMA" }),
    });
    assert.equal(create.status, 201);
    const company = (await create.json()).data;
    assert.equal(company.status, "PENDING");

    const approve = await fetch(`${base}/companies/${company.id}/approve`, {
      method: "PATCH",
      headers,
    });
    assert.equal(approve.status, 200);
    assert.equal((await approve.json()).data.status, "APPROVED");

    const invite = await fetch(`${base}/companies/${company.id}/invitations`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: "site@wamma.com",
        roleName: ROLES.ENGINEER,
        expiresInDays: 5,
      }),
    });
    assert.equal(invite.status, 201);
    const { invitation, token } = (await invite.json()).data;
    assert.ok(token);
    assert.equal(invitation.email, "site@wamma.com");

    const list = await fetch(`${base}/invitations`);
    assert.equal(list.status, 401);

    const listWithAuth = await fetch(`${base}/invitations`, { headers: companyAdminHeaders });
    assert.equal(listWithAuth.status, 403);

    const listSuccess = await fetch(`${base}/invitations`, { headers });
    assert.equal(listSuccess.status, 200);
    assert.equal((await listSuccess.json()).data.items.length, 1);

    const revoke = await fetch(`${base}/invitations/${invitation.id}/revoke`, {
      method: "POST",
      headers,
    });
    assert.equal(revoke.status, 200);
    assert.equal((await revoke.json()).data.status, "REVOKED");

    const badId = await fetch(`${base}/companies/not-a-number`, { headers });
    assert.equal(badId.status, 400);

    const rolesRes = await fetch(`${base}/companies/roles`, { headers });
    assert.equal(rolesRes.status, 200);
    assert.equal((await rolesRes.json()).data.length, Object.values(ROLES).length);
  } finally {
    db.query = originalQuery;
    db.execute = originalExecute;
    db.getConnection = originalGetConnection;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("UTC datetime helpers preserve Date instances and effectiveStatus stays UTC", async () => {
  const now = new Date();
  assert.equal(parseUtcDatetime(now), now);
  assert.equal(
    parseUtcDatetime("2026-01-01 12:00:00").toISOString(),
    "2026-01-01T12:00:00.000Z",
  );
  assert.equal(parseUtcDatetime("invalid"), null);
  assert.equal(toUtcDatetimeString(new Date("2026-01-01T12:00:00.000Z")), "2026-01-01 12:00:00");

  const { service, invitations } = createEnv();
  const company = await service.createCompany({ name: "Wamma", code: "WAMMA" }, 1);
  await service.approveCompany(company.id);
  const { invitation } = await service.createInvitation(
    { email: "dst@wamma.com", roleName: ROLES.WORKER, company_id: company.id },
    1,
  );
  invitations[0].expires_at = new Date(Date.now() + 60_000);
  assert.equal((await service.getInvitation(invitation.id)).effective_status, "PENDING");
  invitations[0].expires_at = new Date(Date.now() - 60_000);
  assert.equal((await service.getInvitation(invitation.id)).effective_status, "EXPIRED");
});

test("companyAdmin swagger fragment declares tagged, secured operations", () => {
  assert.ok(companyAdminDoc.tags.some((t) => t.name === "Companies"));
  assert.ok(companyAdminDoc.tags.some((t) => t.name === "Invitations"));
  assert.ok(companyAdminDoc.schemas.Company);
  assert.ok(companyAdminDoc.schemas.Invitation);
  assert.ok(openApiSpec.paths["/companies"].get);
  assert.ok(openApiSpec.paths["/companies/{id}/approve"].patch);
  assert.ok(openApiSpec.paths["/invitations/{id}/revoke"].post);
  for (const pathItem of Object.values(companyAdminDoc.paths)) {
    for (const operation of Object.values(pathItem)) {
      assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
    }
  }
});
