import { createHash, randomBytes } from "node:crypto";
import db from "../config/database.js";
import { withTransaction } from "../utils/transaction.js";
import { parsePaginationQuery } from "../utils/pagination.js";
import AppError from "../utils/AppError.js";
import {
  ROLES,
  ROLE_DESCRIPTIONS,
  getPermissionsForRole,
} from "../constants/roles.js";
import { parseSearchQuery } from "../utils/validation.js";
import { parseUtcDatetime, toUtcDatetimeString } from "../utils/datetime.js";
import * as defaultRoleModel from "../models/roleModel.js";
import * as defaultCompanyModel from "../models/companyModel.js";
import * as defaultInvitationModel from "../models/companyInvitationModel.js";

export const COMPANY_STATUSES = Object.freeze(["PENDING", "APPROVED", "SUSPENDED"]);
export const INVITATION_STATUSES = Object.freeze([
  "PENDING",
  "ACCEPTED",
  "EXPIRED",
  "REVOKED",
]);

const VALID_INVITATION_ROLES = new Set(
  Object.values(ROLES).filter((role) => role !== ROLES.ADMINISTRATOR),
);
const DEFAULT_EXPIRY_DAYS = 7;
const MAX_EXPIRY_DAYS = 30;

export function normalizeCompanyCode(code) {
  return String(code).trim().toUpperCase();
}

export function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

export function hashInvitationToken(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}

function effectiveStatus(invitation) {
  const expiresAt = parseUtcDatetime(invitation?.expires_at);
  if (
    invitation &&
    invitation.status === "PENDING" &&
    expiresAt &&
    expiresAt.getTime() <= Date.now()
  ) {
    return "EXPIRED";
  }
  return invitation?.status || null;
}

function decorateInvitation(invitation) {
  if (!invitation) return null;
  return {
    ...invitation,
    effective_status: effectiveStatus(invitation),
  };
}

export function createCompanyService({
  executor = db,
  transaction = withTransaction,
  companyModel = defaultCompanyModel,
  invitationModel = defaultInvitationModel,
  roleModel = defaultRoleModel,
} = {}) {
  async function listCompanies(query = {}) {
    const pagination = parsePaginationQuery(
      query,
      companyModel.COMPANY_SORT_FIELDS,
      "created_at",
      "desc",
    );
    const search = parseSearchQuery(query.search);
    const status =
      query.status !== undefined && query.status !== ""
        ? String(query.status).trim().toUpperCase()
        : undefined;

    if (status && !COMPANY_STATUSES.includes(status)) {
      throw new AppError(
        `Invalid 'status' value. Allowed values: ${COMPANY_STATUSES.join(", ")}.`,
        400,
      );
    }

    return companyModel.findAllCompanies(
      { search, status, ...pagination },
      executor,
    );
  }

  async function getCompany(id) {
    const company = await companyModel.findCompanyById(id, executor);
    if (!company) {
      throw new AppError("Company not found.", 404);
    }
    return company;
  }

  async function listCompanyRoles() {
    let roles = await roleModel.findAllRoles(executor);
    if (roles.length === 0) {
      await roleModel.ensureCoreRolesSeeded(executor);
      roles = await roleModel.findAllRoles(executor);
    }
    return roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description || ROLE_DESCRIPTIONS[role.name] || null,
      permissions: getPermissionsForRole(role.name),
    }));
  }

  async function listCompanyMembers(companyId) {
    await getCompany(companyId);
    return companyModel.findActiveMembersByCompany(companyId, executor);
  }

  async function createCompany(payload, adminUserId) {
    const name = String(payload.name || "").trim();
    const rawCode = String(payload.code || "");
    const code = normalizeCompanyCode(rawCode.replace(/\s+/g, "_"));
    const status = payload.status
      ? String(payload.status).trim().toUpperCase()
      : "PENDING";

    if (name.length < 2 || name.length > 150) {
      throw new AppError("Company name must be between 2 and 150 characters.", 400);
    }
    if (!/^[A-Z0-9_-]{2,50}$/.test(code)) {
      throw new AppError(
        "Company code must be 2-50 characters and contain only letters, numbers, underscores, or hyphens.",
        400,
      );
    }
    if (!COMPANY_STATUSES.includes(status)) {
      throw new AppError(
        `Invalid 'status' value. Allowed values: ${COMPANY_STATUSES.join(", ")}.`,
        400,
      );
    }

    const existing = await companyModel.findCompanyByCode(code, executor);
    if (existing) {
      throw new AppError("A company with that code already exists.", 409);
    }

    const id = await companyModel.createCompany(
      { name, code, status, createdBy: adminUserId || null },
      executor,
    );
    return getCompany(id);
  }

  async function approveCompany(id) {
    const company = await getCompany(id);
    if (company.status === "APPROVED") {
      throw new AppError("Company is already approved.", 409);
    }
    const updated = await companyModel.updateCompanyStatus(id, "APPROVED", executor);
    if (!updated) {
      throw new AppError("Company not found.", 404);
    }
    return getCompany(id);
  }

  async function suspendCompany(id) {
    const company = await getCompany(id);
    if (company.status === "SUSPENDED") {
      throw new AppError("Company is already suspended.", 409);
    }
    await transaction(async (conn) => {
      const updated = await companyModel.updateCompanyStatus(id, "SUSPENDED", conn);
      if (!updated) {
        throw new AppError("Company not found.", 404);
      }
      await invitationModel.revokePendingInvitationsForCompany(id, conn);
    });
    return getCompany(id);
  }

  async function listInvitations(query = {}, companyIdScope = undefined) {
    const pagination = parsePaginationQuery(
      query,
      invitationModel.INVITATION_SORT_FIELDS,
      "created_at",
      "desc",
    );
    const search = parseSearchQuery(query.search);
    const status =
      query.status !== undefined && query.status !== ""
        ? String(query.status).trim().toUpperCase()
        : undefined;

    if (status && !INVITATION_STATUSES.includes(status)) {
      throw new AppError(
        `Invalid 'status' value. Allowed values: ${INVITATION_STATUSES.join(", ")}.`,
        400,
      );
    }

    const companyId =
      companyIdScope !== undefined
        ? companyIdScope
        : query.company_id !== undefined && query.company_id !== ""
          ? query.company_id
          : undefined;

    if (companyId !== undefined) {
      await getCompany(companyId);
    }

    const result = await invitationModel.findAllInvitations(
      { companyId, status, search, ...pagination },
      executor,
    );
    return {
      ...result,
      items: result.items.map(decorateInvitation),
    };
  }

  async function getInvitation(id) {
    const invitation = await invitationModel.findInvitationById(id, executor);
    if (!invitation) {
      throw new AppError("Invitation not found.", 404);
    }
    return decorateInvitation(invitation);
  }

  async function createInvitation(payload, adminUserId, companyIdScope = undefined) {
    const email = normalizeEmail(payload.email || "");
    const roleName = String(payload.roleName || payload.role_name || "")
      .trim()
      .toLowerCase();
    const companyId = companyIdScope !== undefined ? companyIdScope : payload.company_id;
    const expiresInDays =
      payload.expiresInDays === undefined || payload.expiresInDays === ""
        ? DEFAULT_EXPIRY_DAYS
        : Number(payload.expiresInDays);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
      throw new AppError("A valid email address is required.", 400);
    }
    if (roleName === ROLES.ADMINISTRATOR) {
      throw new AppError(
        "Administrator is a system role and cannot be assigned through company invitations.",
        400,
      );
    }
    if (!VALID_INVITATION_ROLES.has(roleName)) {
      throw new AppError(
        `Invalid role. Allowed values: ${[...VALID_INVITATION_ROLES].join(", ")}.`,
        400,
      );
    }
    if (
      !Number.isInteger(expiresInDays) ||
      expiresInDays < 1 ||
      expiresInDays > MAX_EXPIRY_DAYS
    ) {
      throw new AppError(
        `expiresInDays must be an integer between 1 and ${MAX_EXPIRY_DAYS}.`,
        400,
      );
    }
    if (companyId === undefined || companyId === null || companyId === "") {
      throw new AppError("company_id is required.", 400);
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashInvitationToken(token);
    const expiresAt = toUtcDatetimeString(
      new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000),
    );

    const invitationId = await transaction(async (conn) => {
      const lockedCompany = await companyModel.lockCompanyById(companyId, conn);
      if (!lockedCompany) {
        throw new AppError("Company not found.", 404);
      }
      if (lockedCompany.status !== "APPROVED") {
        throw new AppError("Only approved companies can receive invitations.", 409);
      }

      const role = await roleModel.findRoleByName(roleName, conn);
      if (!role) {
        throw new AppError("Selected role is not configured in the database.", 400);
      }

      const activeMembership =
        await invitationModel.findActiveMembershipByCompanyAndEmail(
          companyId,
          email,
          conn,
        );
      if (activeMembership) {
        throw new AppError("That user is already an active member of this company.", 409);
      }

      const pending = await invitationModel.findPendingInvitationByCompanyAndEmail(
        companyId,
        email,
        conn,
      );
      if (pending) {
        if (effectiveStatus(pending) === "PENDING") {
          throw new AppError(
            "A pending invitation already exists for this email and company.",
            409,
          );
        }
        await invitationModel.revokeInvitation(pending.id, conn);
      }
      return invitationModel.createInvitation(
        {
          companyId,
          email,
          roleId: role.id,
          tokenHash,
          expiresAt,
          invitedBy: adminUserId || null,
        },
        conn,
      );
    });

    const invitation = await getInvitation(invitationId);
    return { invitation, token };
  }

  async function revokeInvitation(id) {
    const invitation = await getInvitation(id);
    if (invitation.effective_status !== "PENDING") {
      throw new AppError("Only pending invitations can be revoked.", 409);
    }
    const updated = await invitationModel.revokeInvitation(id, executor);
    if (!updated) {
      throw new AppError("Invitation is no longer pending.", 409);
    }
    return getInvitation(id);
  }

  return {
    listCompanies,
    getCompany,
    listCompanyRoles,
    listCompanyMembers,
    createCompany,
    approveCompany,
    suspendCompany,
    listInvitations,
    getInvitation,
    createInvitation,
    revokeInvitation,
  };
}

const companyService = createCompanyService();

export default companyService;
