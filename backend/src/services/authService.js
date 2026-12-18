import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import defaultDb from "../config/database.js";
import * as defaultUserModel from "../models/userModel.js";
import * as defaultRoleModel from "../models/roleModel.js";
import * as defaultInvitationModel from "../models/invitationModel.js";
import {
  DEFAULT_SELF_REGISTER_ROLE,
  getPermissionsForRole,
} from "../constants/roles.js";
import AppError from "../utils/AppError.js";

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
 * Generate a signed JWT access token.
 * Company workspace ID is attached only after selecting a company.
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
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "15m" },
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

  async function registerUser({ fullName, email, password, phone = null }) {
    const existing = await userModel.findUserByEmail(email);
    if (existing) {
      throw new AppError("An account with this email already exists.", 409);
    }

    let defaultRole = await roleModel.findRoleByName(
      DEFAULT_SELF_REGISTER_ROLE,
    );
    if (!defaultRole && typeof roleModel.ensureCoreRolesSeeded === "function") {
      await roleModel.ensureCoreRolesSeeded();
      defaultRole = await roleModel.findRoleByName(DEFAULT_SELF_REGISTER_ROLE);
    }
    if (!defaultRole) {
      throw new AppError(
        `Default role '${DEFAULT_SELF_REGISTER_ROLE}' is not configured in the database.`,
        500,
      );
    }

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
    const user = await userModel.findUserByEmail(email);
    if (!user) {
      throw new AppError("Invalid email or password.", 401);
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      throw new AppError("Invalid email or password.", 401);
    }

    if (!user.is_active) {
      throw new AppError(
        "Your account is not active. Please contact an administrator.",
        403,
      );
    }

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

      if (
        invitation.status !== "PENDING" ||
        new Date(invitation.expires_at) <= new Date()
      ) {
        throw new AppError(
          "This invitation has expired or has already been used.",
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
        // Reuse the existing user account without overwriting its password.
        userId = existingUser.id;
      } else {
        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        userId = await userModel.createUser(
          {
            roleId: invitation.role_id,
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
    listAvailableRoles,
    selectCompanyWorkspace,
    acceptCompanyInvitation,
  };
}

const authService = createAuthService();
export default authService;
