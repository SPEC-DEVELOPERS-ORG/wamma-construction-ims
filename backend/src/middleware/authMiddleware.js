import jwt from "jsonwebtoken";
import { hasPermission } from "../constants/roles.js";

/**
 * Verify JWT Bearer token and attach decoded user claims to req.user.
 */
export const protect = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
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

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = {
      id: decoded.sub,
      role: decoded.role || null,
      roleId: decoded.roleId ?? null,
      companyId: decoded.companyId || null,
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
 * Require an active company workspace in the JWT token.
 */
export const requireCompany = (req, res, next) => {
  if (!req.user?.companyId) {
    return res.status(403).json({
      success: false,
      message: "Please select a company first.",
    });
  }

  return next();
};

/**
 * Restrict route access to users holding one of the specified roles.
 */
export const requireRole = (...allowedRoles) => {
  const normalizedAllowed = allowedRoles.map((role) =>
    String(role).trim().toLowerCase(),
  );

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
 */
export const requirePermission = (...requiredPermissions) => {
  return (req, res, next) => {
    const userRole = req.user?.role;

    const authorized =
      Boolean(userRole) &&
      requiredPermissions.every((permission) =>
        hasPermission(userRole, permission),
      );

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions for this resource.",
      });
    }

    return next();
  };
};
