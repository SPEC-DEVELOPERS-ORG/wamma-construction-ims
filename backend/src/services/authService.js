import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import defaultDb from "../config/database.js";
import * as defaultUserModel from "../models/userModel.js";
import * as defaultRoleModel from "../models/roleModel.js";
import * as defaultInvitationModel from "../models/invitationModel.js";
import {
  DEFAULT_SELF_REGISTER_ROLE,
  ROLES,
  getPermissionsForRole,
} from "../constants/roles.js";
import { JWT_AUDIENCE, JWT_ISSUER } from "../middleware/authMiddleware.js";
import AppError from "../utils/AppError.js";
import { parsePaginationQuery } from "../utils/pagination.js";
import { parseUtcDatetime } from "../utils/datetime.js";
import {
  parseOptionalBooleanQuery,
  parseSearchQuery,
  validateEnumValue,
} from "../utils/validation.js";
import {
  bumpUserTokenVersion,
  checkLoginLockout,
  clearFailedLogins,
  getUserTokenVersion,
  recordFailedLogin,
  revokeToken,
} from "../utils/tokenRevocation.js";

const BCRYPT_ROUNDS = 12;

function sanitizeUser(user) {
  const roleName = user.role_name || null;
  return {
    id: user.id,
    fullName: user.full_name,
    username: user.username ?? null,
    employeeId: user.employee_id ?? null,
    email: user.email,
    phone: user.phone ?? null,
    role: roleName,
    roleId: user.role_id,
    isActive: Boolean(user.is_active),
    lastLogin: user.last_login ?? null,
    permissions: getPermissionsForRole(roleName),
    createdAt: user.created_at ?? null,
  };
}

/**
 * Generate a signed JWT access token with issuer, audience, jti, and token version.
 */
export function generateAccessToken({
  userId,
  role = null,
  roleId = null,
  companyId = null,
  isSystemAdmin = false,
}) {
  if (!process.env.JWT_SECRET) {
    throw new AppError("JWT configuration is missing on the server.", 500);
  }

  return jwt.sign(
    {
      sub: String(userId),
      role: role ? String(role) : null,
      roleId: roleId !== null && roleId !== undefined ? Number(roleId) : null,
      companyId: companyId ? String(companyId) : null,
      isSystemAdmin: Boolean(isSystemAdmin),
      tv: getUserTokenVersion(userId),
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN || "15m",
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      jwtid: crypto.randomUUID(),
    },
  );
}

/**
 * Factory allowing dependency injection in unit tests while defaulting
 * to the shared MySQL pool and models in production.
 */
export function createAuthService({
  db = defaultDb,
  userModel = defaultUserModel,
  roleModel = defaultRoleModel,
  invitationModel = defaultInvitationModel,
} = {}) {
  const expiresIn = () => process.env.JWT_EXPIRES_IN || "15m";

  async function resolveRoleOrThrow(roleName) {
    let roleRecord = await roleModel.findRoleByName(roleName);
    if (!roleRecord && typeof roleModel.ensureCoreRolesSeeded === "function") {
      await roleModel.ensureCoreRolesSeeded();
      roleRecord = await roleModel.findRoleByName(roleName);
    }
    if (!roleRecord) {
      throw new AppError(
        `Role '${roleName}' is not configured in the database.`,
        500,
      );
    }
    return roleRecord;
  }

  async function registerUser({ fullName, email, password, phone = null }) {
    const existing = await userModel.findUserByEmail(email);
    if (existing) {
      throw new AppError("An account with this email already exists.", 409);
    }

    const defaultRole = await resolveRoleOrThrow(DEFAULT_SELF_REGISTER_ROLE);
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    let userId;
    try {
      userId = await userModel.createUser({
        roleId: defaultRole.id,
        fullName,
        email,
        passwordHash,
        phone,
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        throw new AppError("An account with this email already exists.", 409);
      }
      throw error;
    }

    const createdUser = await userModel.findUserById(userId);
    const sanitized = sanitizeUser(createdUser);
    const accessToken = generateAccessToken({
      userId: sanitized.id,
      role: sanitized.role,
      roleId: sanitized.roleId,
      isSystemAdmin: false,
    });

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: expiresIn(),
      user: sanitized,
    };
  }

  async function loginUser({ email, password }) {
    const lockout = checkLoginLockout(email);
    if (lockout.locked) {
      throw new AppError(
        `Too many failed login attempts. Account temporarily locked; try again in ${lockout.retryAfterSeconds} seconds.`,
        429,
      );
    }

    const user = await userModel.findUserByEmail(email);
    if (!user) {
      recordFailedLogin(email);
      throw new AppError("Invalid email or password.", 401);
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      recordFailedLogin(email);
      throw new AppError("Invalid email or password.", 401);
    }

    if (!user.is_active) {
      throw new AppError(
        "Your account is not active. Please contact an administrator.",
        403,
      );
    }

    clearFailedLogins(email);

    if (typeof userModel.updateLastLogin === "function") {
      await userModel.updateLastLogin(user.id);
    }

    const [systemAdmin, memberships] = await Promise.all([
      userModel.isSystemAdmin(user.id),
      userModel.findActiveMembershipsByUserId(user.id),
    ]);

    const accessToken = generateAccessToken({
      userId: user.id,
      role: user.role_name,
      roleId: user.role_id,
      isSystemAdmin: systemAdmin,
    });

    const sanitized = sanitizeUser({
      ...user,
      last_login: user.last_login ?? new Date(),
    });

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: expiresIn(),
      user: {
        ...sanitized,
        isSystemAdmin: systemAdmin,
      },
      memberships,
      requiresCompanySelection: memberships.length > 0,
    };
  }

  async function getCurrentUserProfile(userId, activeCompanyId = null) {
    const user = await userModel.findUserById(userId);
    if (!user || !user.is_active) {
      throw new AppError("Account is unavailable.", 401);
    }

    const [systemAdmin, memberships] = await Promise.all([
      userModel.isSystemAdmin(user.id),
      userModel.findActiveMembershipsByUserId(user.id),
    ]);

    const sanitized = sanitizeUser(user);
    const activeCompany = activeCompanyId
      ? memberships.find(
          (membership) =>
            String(membership.company_id) === String(activeCompanyId),
        ) || null
      : null;

    const permissions = activeCompany
      ? getPermissionsForRole(activeCompany.role_name)
      : sanitized.permissions;

    return {
      user: sanitized,
      isSystemAdmin: systemAdmin,
      activeCompanyId,
      activeCompany,
      permissions,
      memberships,
    };
  }

  async function changeUserPassword(userId, { currentPassword, newPassword }) {
    const credentials = await userModel.findUserCredentialsById(userId);
    if (!credentials || !credentials.is_active) {
      throw new AppError("Account is unavailable.", 401);
    }

    const matches = await bcrypt.compare(
      currentPassword,
      credentials.password_hash,
    );
    if (!matches) {
      throw new AppError("Current password is incorrect.", 401);
    }

    const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await userModel.updatePasswordHash(userId, newHash);
    bumpUserTokenVersion(userId);
  }

  function logoutUser(reqUser) {
    if (reqUser?.jti) {
      revokeToken(reqUser.jti, reqUser.exp);
    }
  }

  async function listAvailableRoles() {
    let roles = await roleModel.findAllRoles();
    if (
      roles.length === 0 &&
      typeof roleModel.ensureCoreRolesSeeded === "function"
    ) {
      await roleModel.ensureCoreRolesSeeded();
      roles = await roleModel.findAllRoles();
    }
    return roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      permissions: getPermissionsForRole(role.name),
    }));
  }

  const VALID_ROLE_NAMES = new Set(Object.values(ROLES));

  async function listUsers(query = {}) {
    const pagination = parsePaginationQuery(
      query,
      userModel.USER_SORT_FIELDS,
      "created_at",
      "desc",
    );
    const search = parseSearchQuery(query.search);
    const role = query.role !== undefined && query.role !== ""
      ? validateEnumValue(query.role, VALID_ROLE_NAMES, "role", { lowercase: true })
      : undefined;
    const isActive = parseOptionalBooleanQuery(query.isActive, "isActive");

    const result = await userModel.findAllUsers({
      search,
      role,
      isActive,
      ...pagination,
    });

    return {
      items: result.items.map(sanitizeUser),
      pagination: result.pagination,
    };
  }

  async function createUserByAdmin({
    fullName,
    email,
    password,
    phone = null,
    roleName,
  }) {
    const existing = await userModel.findUserByEmail(email);
    if (existing) {
      throw new AppError("An account with this email already exists.", 409);
    }

    const targetRole = await resolveRoleOrThrow(roleName);
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    let userId;
    try {
      userId = await userModel.createUser({
        roleId: targetRole.id,
        fullName,
        email,
        passwordHash,
        phone,
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        throw new AppError("An account with this email already exists.", 409);
      }
      throw error;
    }

    const createdUser = await userModel.findUserById(userId);
    return sanitizeUser(createdUser);
  }

  async function updateUserRoleByAdmin(adminUserId, targetUserId, roleName) {
    if (String(adminUserId) === String(targetUserId)) {
      throw new AppError(
        "Administrators cannot modify their own role.",
        403,
      );
    }

    const targetUser = await userModel.findUserById(targetUserId);
    if (!targetUser) {
      throw new AppError("User not found.", 404);
    }

    const targetRole = await resolveRoleOrThrow(roleName);
    await userModel.updateUserRole(targetUserId, targetRole.id);
    bumpUserTokenVersion(targetUserId);

    const updated = await userModel.findUserById(targetUserId);
    return sanitizeUser(updated);
  }

  async function updateUserStatusByAdmin(adminUserId, targetUserId, isActive) {
    if (String(adminUserId) === String(targetUserId)) {
      throw new AppError(
        "Administrators cannot change their own active status.",
        403,
      );
    }

    const targetUser = await userModel.findUserById(targetUserId);
    if (!targetUser) {
      throw new AppError("User not found.", 404);
    }

    await userModel.updateUserStatus(targetUserId, isActive);
    if (!isActive) {
      bumpUserTokenVersion(targetUserId);
    }

    const updated = await userModel.findUserById(targetUserId);
    return sanitizeUser(updated);
  }

  async function selectCompanyWorkspace(userId, companyId) {
    if (typeof userModel.findUserById === "function") {
      const user = await userModel.findUserById(userId);
      if (!user || !user.is_active) {
        throw new AppError("Account is unavailable.", 401);
      }
    }

    const membership = await userModel.findActiveMembershipForCompany(
      userId,
      companyId,
    );

    if (!membership) {
      throw new AppError(
        "You do not have active access to this company.",
        403,
      );
    }

    const systemAdmin =
      typeof userModel.isSystemAdmin === "function"
        ? await userModel.isSystemAdmin(userId)
        : false;

    const accessToken = generateAccessToken({
      userId,
      role: membership.role_name,
      roleId: membership.role_id,
      companyId: membership.company_id,
      isSystemAdmin: systemAdmin,
    });

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: expiresIn(),
      activeCompany: membership,
    };
  }

  async function acceptCompanyInvitation({ token, fullName, password }) {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    let connection;

    try {
      connection = await db.getConnection();
      await connection.beginTransaction();

      const invitation =
        await invitationModel.findInvitationByTokenHashForUpdate(
          tokenHash,
          connection,
        );

      if (!invitation) {
        throw new AppError("Invalid invitation.", 400);
      }

      const expiresAt = parseUtcDatetime(invitation.expires_at);
      if (
        invitation.status !== "PENDING" ||
        !expiresAt ||
        expiresAt <= new Date()
      ) {
        throw new AppError(
          "This invitation has expired or has already been used.",
          400,
        );
      }

      const invitedRole = await roleModel.findRoleById(
        invitation.role_id,
        connection,
      );
      if (invitedRole?.name === ROLES.ADMINISTRATOR) {
        throw new AppError(
          "Administrator is a system role and cannot be assigned through company invitations.",
          400,
        );
      }

      const existingUser = await userModel.findUserByEmail(
        invitation.email,
        connection,
      );

      let userId;
      if (existingUser) {
        if (!existingUser.is_active) {
          throw new AppError(
            "Your account is not active. Please contact an administrator.",
            403,
          );
        }
        userId = existingUser.id;
      } else {
        const defaultRole = await roleModel.findRoleByName(
          DEFAULT_SELF_REGISTER_ROLE,
          connection,
        );
        if (!defaultRole) {
          throw new AppError("Default user role is not configured.", 500);
        }
        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        userId = await userModel.createUser(
          {
            roleId: defaultRole.id,
            fullName,
            email: invitation.email,
            passwordHash,
          },
          connection,
        );
      }

      try {
        await invitationModel.createCompanyMembership(
          {
            userId,
            companyId: invitation.company_id,
            roleId: invitation.role_id,
          },
          connection,
        );
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          throw new AppError(
            "You are already a member of this company.",
            409,
          );
        }
        throw error;
      }

      await invitationModel.markInvitationAccepted(invitation.id, connection);
      await connection.commit();
    } catch (error) {
      if (connection) {
        await connection.rollback();
      }
      throw error;
    } finally {
      if (connection) {
        connection.release();
      }
    }
  }

  return {
    registerUser,
    loginUser,
    getCurrentUserProfile,
    changeUserPassword,
    logoutUser,
    listAvailableRoles,
    listUsers,
    createUserByAdmin,
    updateUserRoleByAdmin,
    updateUserStatusByAdmin,
    selectCompanyWorkspace,
    acceptCompanyInvitation,
  };
}

const authService = createAuthService();
export default authService;
