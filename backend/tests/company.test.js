import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createHash } from "node:crypto";

import { createCompanyService, hashInvitationToken } from "../src/services/companyService.js";
import { createCompanyController } from "../src/controllers/companyController.js";
import { createAuthService } from "../src/services/authService.js";
import { ROLES } from "../src/constants/roles.js";
import AppError from "../src/utils/AppError.js";
import errorHandler from "../src/middleware/errorHandler.js";
import {
  validateCreateCompany,
  validateCreateInvitation,
} from "../src/middleware/validateCompany.js";
import { validateIdParam } from "../src/utils/validation.js";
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
  };

  const service = createCompanyService({
    companyModel,
    invitationModel,
    roleModel,
    transaction: async (cb) => cb({}),
  });

  return { service, companies, invitations, memberships, roles, invitationModel };
}

function mountAdminApp(service) {
  const app = express();
  app.use(express.json());
  const controller = createCompanyController(service);
  const adminGuard = (req, res, next) => {
    if (req.headers["x-role"] !== ROLES.ADMINISTRATOR) {
      return next(new AppError("Administrator role required.", 403));
    }
    req.user = { id: 1, role: ROLES.ADMINISTRATOR, isSystemAdmin: true };
    return next();
  };
  const guard = [adminGuard];

  app.get("/companies", ...guard, controller.listCompanies);
  app.get("/companies/roles", ...guard, controller.listCompanyRoles);
  app.get("/companies/invitations", ...guard, controller.listInvitations);
  app.post(
    "/companies/invitations",
    ...guard,
    validateCreateInvitation,
    controller.createInvitation,
  );
  app.post(
    "/companies/invitations/:id/revoke",
    ...guard,
    validateIdParam("id"),
    controller.revokeInvitation,
  );
  app.post(
    "/companies",
    ...guard,
    validateCreateCompany,
    controller.createCompany,
  );
  app.get("/companies/:id", ...guard, validateIdParam("id"), controller.getCompany);
  app.get(
    "/companies/:id/members",
    ...guard,
    validateIdParam("id"),
    controller.listCompanyMembers,
  );
  app.get(
    "/companies/:id/invitations",
    ...guard,
    validateIdParam("id"),
    controller.listCompanyInvitations,
  );
  app.post(
    "/companies/:id/invitations",
    ...guard,
    validateIdParam("id"),
    validateCreateInvitation,
    controller.createCompanyInvitation,
  );
  app.patch(
    "/companies/:id/approve",
    ...guard,
    validateIdParam("id"),
    controller.approveCompany,
  );
  app.patch(
    "/companies/:id/suspend",
    ...guard,
    validateIdParam("id"),
    controller.suspendCompany,
  );
  app.use(errorHandler);
  return app;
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
      createUser: async () => 77,
      findUserById: async () => ({
        id: 77,
        role_id: roles.find((r) => r.name === ROLES.ENGINEER).id,
        role_name: ROLES.ENGINEER,
        is_active: 1,
        full_name: "New User",
        email: "newuser@wamma.com",
      }),
      isSystemAdmin: async () => false,
    },
    roleModel: {
      findRoleByName: async (name) => roles.find((r) => r.name === name) || null,
    },
    invitationModel: {
      findInvitationByTokenHashForUpdate: async (tokenHash) =>
        tokenHash === invitation.token_hash ? { ...invitation } : null,
      createCompanyMembership: async (payload) => {
        accepted = payload.userId === 77 && payload.companyId === company.id;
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

test("company admin HTTP endpoints enforce role guard and envelope", async () => {
  const { service } = createEnv();
  const app = mountAdminApp(service);
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const unauth = await fetch(`${base}/companies`);
    assert.equal(unauth.status, 403);
    assert.equal((await unauth.json()).success, false);

    const headers = { "x-role": ROLES.ADMINISTRATOR, "content-type": "application/json" };

    const badCreate = await fetch(`${base}/companies`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "X", code: "!!" }),
    });
    assert.equal(badCreate.status, 400);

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

    const list = await fetch(`${base}/companies/invitations`);
    assert.equal(list.status, 403);

    const listWithAuth = await fetch(`${base}/companies/invitations`, { headers });
    assert.equal(listWithAuth.status, 200);
    assert.equal((await listWithAuth.json()).data.items.length, 1);

    const revoke = await fetch(`${base}/companies/invitations/${invitation.id}/revoke`, {
      method: "POST",
      headers,
    });
    assert.equal(revoke.status, 200);
    assert.equal((await revoke.json()).data.status, "REVOKED");

    const badId = await fetch(`${base}/companies/not-a-number`, { headers });
    assert.equal(badId.status, 400);

    const roles = await fetch(`${base}/companies/roles`, { headers });
    assert.equal(roles.status, 200);
    assert.equal((await roles.json()).data.length, Object.values(ROLES).length);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("companyAdmin swagger fragment declares tagged, secured operations", () => {
  assert.ok(companyAdminDoc.tags.some((t) => t.name === "Companies"));
  assert.ok(companyAdminDoc.tags.some((t) => t.name === "Invitations"));
  assert.ok(companyAdminDoc.schemas.Company);
  assert.ok(companyAdminDoc.schemas.Invitation);
  assert.ok(companyAdminDoc.paths["/companies"].get);
  assert.ok(companyAdminDoc.paths["/companies/{id}/approve"].patch);
  assert.ok(companyAdminDoc.paths["/invitations/{id}/revoke"].post);
  for (const pathItem of Object.values(companyAdminDoc.paths)) {
    for (const operation of Object.values(pathItem)) {
      assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
    }
  }
});
