import jwt from "jsonwebtoken";
import { getPermissionsForRole, hasPermission } from "../constants/roles.js";
import * as defaultUserModel from "../models/userModel.js";
import * as defaultCompanyModel from "../models/companyModel.js";
import {
  getUserTokenVersion,
  isTokenRevoked,
} from "../utils/tokenRevocation.js";

export const JWT_ISSUER = "wcims-api";
export const JWT_AUDIENCE = "wcims-client";

/**
 * Verify JWT Bearer token (HS256, issuer, audience, revocation) and attach claims to req.user.
 */
export const protect = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || typeof authHeader !== "string") {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in.",
      });
    }

    const [scheme, token] = authHeader.trim().split(/\s+/);
    if (scheme?.toLowerCase() !== "bearer" || !token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "JWT configuration is missing on the server.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (decoded.jti && isTokenRevoked(decoded.jti)) {
      return res.status(401).json({
        success: false,
        message: "Access token has been revoked. Please log in again.",
      });
    }

    const currentVersion = getUserTokenVersion(decoded.sub);
    if (decoded.tv !== undefined && Number(decoded.tv) < currentVersion) {
      return res.status(401).json({
        success: false,
        message: "Session has been invalidated. Please log in again.",
      });
    }

    req.user = {
      id: decoded.sub,
      role: decoded.role || null,
      roleId: decoded.roleId ?? null,
      companyId: decoded.companyId || null,
      isSystemAdmin: Boolean(decoded.isSystemAdmin),
      permissions: getPermissionsForRole(decoded.role),
      jti: decoded.jti || null,
      exp: decoded.exp || null,
    };

    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired access token.",
    });
  }
};

/**
 * Factory for live DB verification of active status and current role on sensitive endpoints.
 */
export function createRequireActiveUser(userModel = defaultUserModel) {
  return async (req, res, next) => {
    try {
      const user = await userModel.findUserById(req.user?.id);
      if (!user || !user.is_active) {
        return res.status(401).json({
          success: false,
          message: "Account is unavailable or deactivated.",
        });
      }

      const tokenRole = req.user?.role
        ? String(req.user.role).trim().toLowerCase()
        : null;
      const liveRole = user.role_name
        ? String(user.role_name).trim().toLowerCase()
        : null;

      if (!req.user?.companyId && tokenRole && liveRole && tokenRole !== liveRole) {
        return res.status(401).json({
          success: false,
          message: "Your account role has changed. Please log in again.",
        });
      }

      const systemAdmin =
        typeof userModel.isSystemAdmin === "function"
          ? await userModel.isSystemAdmin(user.id)
          : req.user.isSystemAdmin;

      req.user.isSystemAdmin = Boolean(systemAdmin);
      if (!req.user.companyId && liveRole) {
        req.user.role = liveRole;
        req.user.roleId = user.role_id;
        req.user.permissions = getPermissionsForRole(liveRole);
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export const requireActiveUser = createRequireActiveUser();

/**
 * Require an active company workspace in the JWT token and verify its live status.
 */
export function createRequireCompany(companyModel = defaultCompanyModel) {
  return async (req, res, next) => {
    const companyId = req.user?.companyId;
    if (!companyId) {
      return res.status(403).json({
        success: false,
        message: "Please select a company first.",
      });
    }

    try {
      const company = await companyModel.findCompanyStatusById(companyId);
      if (company && String(company.status).trim().toUpperCase() === "SUSPENDED") {
        return res.status(403).json({
          success: false,
          message: "Company workspace is suspended. Access is currently restricted.",
        });
      }
    } catch (error) {
      return next(error);
    }

    return next();
  };
}

export const requireCompany = createRequireCompany();

/**
 * Require platform-level system administrator privileges.
 */
export const requireSystemAdmin = (req, res, next) => {
  if (!req.user?.isSystemAdmin) {
    return res.status(403).json({
      success: false,
      message: "System administrator access is required.",
    });
  }

  return next();
};

/**
 * Restrict route access to users holding one of the specified roles.
 */
export const requireRole = (...allowedRoles) => {
  const normalizedAllowed = allowedRoles
    .flat()
    .map((role) => String(role).trim().toLowerCase());

  return (req, res, next) => {
    const userRole = req.user?.role
      ? String(req.user.role).trim().toLowerCase()
      : null;

    if (!userRole || !normalizedAllowed.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action.",
      });
    }

    return next();
  };
};

/**
 * Restrict route access to roles that hold all specified RBAC permission keys.
 * System administrators bypass company-membership role checks.
 */
export const requirePermission = (...requiredPermissions) => {
  const permissions = requiredPermissions.flat();

  return (req, res, next) => {
    if (req.user?.isSystemAdmin === true) {
      return next();
    }

    const userRole = req.user?.role;

    const authorized =
      Boolean(userRole) &&
      permissions.every((permission) => hasPermission(userRole, permission));

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions for this resource.",
      });
    }

    return next();
  };
};

/**
 * Restrict route access to roles that hold at least one of the specified RBAC permission keys.
 * System administrators bypass company-membership role checks.
 */
export const requireAnyPermission = (...candidatePermissions) => {
  const permissions = candidatePermissions.flat();

  return (req, res, next) => {
    if (req.user?.isSystemAdmin === true) {
      return next();
    }

    const userRole = req.user?.role;

    const authorized =
      Boolean(userRole) &&
      permissions.some((permission) => hasPermission(userRole, permission));

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions for this resource.",
      });
    }

    return next();
  };
};
