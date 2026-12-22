import AppError from "../utils/AppError.js";
import { DEFAULT_SELF_REGISTER_ROLE, ROLES } from "../constants/roles.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const VALID_ROLE_NAMES = new Set(Object.values(ROLES));

function normalizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function assertValidEmail(email, next) {
  const normalized = normalizeString(email).toLowerCase();
  if (!normalized) {
    next(new AppError("Email is required.", 400));
    return null;
  }
  if (normalized.length > 150 || !EMAIL_REGEX.test(normalized)) {
    next(new AppError("Please provide a valid email address.", 400));
    return null;
  }
  return normalized;
}

function assertValidPassword(password, fieldLabel, next) {
  if (typeof password !== "string" || password.length === 0) {
    next(new AppError(`${fieldLabel} is required.`, 400));
    return false;
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    next(
      new AppError(
        `${fieldLabel} must contain at least ${MIN_PASSWORD_LENGTH} characters.`,
        400,
      ),
    );
    return false;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    next(
      new AppError(
        `${fieldLabel} must not exceed ${MAX_PASSWORD_LENGTH} characters.`,
        400,
      ),
    );
    return false;
  }
  if (!PASSWORD_COMPLEXITY_REGEX.test(password)) {
    next(
      new AppError(
        `${fieldLabel} must include at least one uppercase letter, one lowercase letter, and one number.`,
        400,
      ),
    );
    return false;
  }
  return true;
}

function parseOptionalPhone(rawPhone, next) {
  if (rawPhone !== undefined && rawPhone !== null && typeof rawPhone !== "string") {
    next(new AppError("Phone number must be a string.", 400));
    return { valid: false, phone: null };
  }

  const normalizedPhone = normalizeString(rawPhone);
  const phone = normalizedPhone || null;

  if (phone && phone.length > 30) {
    next(new AppError("Phone number must not exceed 30 characters.", 400));
    return { valid: false, phone: null };
  }

  return { valid: true, phone };
}

/**
 * Validate POST /api/auth/register payload.
 */
export function validateRegister(req, res, next) {
  const fullName = normalizeString(req.body?.fullName ?? req.body?.name);
  const requestedRole = req.body?.role ?? req.body?.roleName;

  if (!fullName || fullName.length < 2 || fullName.length > 120) {
    return next(
      new AppError("Full name must be between 2 and 120 characters.", 400),
    );
  }

  const { valid, phone } = parseOptionalPhone(req.body?.phone, next);
  if (!valid) return;

  // Prevent privilege escalation on public self-registration.
  if (
    requestedRole !== undefined &&
    requestedRole !== null &&
    String(requestedRole).trim() !== "" &&
    String(requestedRole).trim().toLowerCase() !== DEFAULT_SELF_REGISTER_ROLE
  ) {
    return next(
      new AppError(
        "Self-registration cannot assign privileged roles. Only administrator accounts can assign elevated roles.",
        403,
      ),
    );
  }

  const email = assertValidEmail(req.body?.email, next);
  if (!email) return;

  if (!assertValidPassword(req.body?.password, "Password", next)) return;

  req.validatedBody = {
    fullName,
    email,
    password: req.body.password,
    phone,
  };
  return next();
}

/**
 * Validate POST /api/auth/login payload.
 */
export function validateLogin(req, res, next) {
  const email = assertValidEmail(req.body?.email, next);
  if (!email) return;

  const password = req.body?.password;
  if (typeof password !== "string" || password.length === 0) {
    return next(new AppError("Email and password are required.", 400));
  }

  req.validatedBody = { email, password };
  return next();
}

/**
 * Validate PATCH /api/auth/me/password payload.
 */
export function validateChangePassword(req, res, next) {
  const { currentPassword, newPassword } = req.body || {};

  if (typeof currentPassword !== "string" || currentPassword.length === 0) {
    return next(new AppError("Current password is required.", 400));
  }

  if (!assertValidPassword(newPassword, "New password", next)) return;

  if (currentPassword === newPassword) {
    return next(
      new AppError("New password must be different from your current password.", 400),
    );
  }

  req.validatedBody = { currentPassword, newPassword };
  return next();
}

/**
 * Validate POST /api/auth/select-company payload.
 */
export function validateSelectCompany(req, res, next) {
  const rawCompanyId = req.body?.companyId;

  if (rawCompanyId === undefined || rawCompanyId === null || rawCompanyId === "") {
    return next(new AppError("Company ID is required.", 400));
  }

  const companyId = Number(rawCompanyId);
  if (!Number.isInteger(companyId) || companyId <= 0) {
    return next(
      new AppError("Company ID must be a valid positive integer.", 400),
    );
  }

  req.validatedBody = { companyId };
  return next();
}

/**
 * Validate POST /api/auth/accept-invitation payload.
 */
export function validateAcceptInvitation(req, res, next) {
  const token = normalizeString(req.body?.token);
  const fullName = normalizeString(req.body?.fullName ?? req.body?.name);

  if (!token) {
    return next(new AppError("Invitation token is required.", 400));
  }
  if (!fullName || fullName.length < 2 || fullName.length > 120) {
    return next(
      new AppError("Full name must be between 2 and 120 characters.", 400),
    );
  }
  if (!assertValidPassword(req.body?.password, "Password", next)) return;

  req.validatedBody = {
    token,
    fullName,
    password: req.body.password,
  };
  return next();
}

/**
 * Validate POST /api/auth/users (administrator user provisioning).
 */
export function validateAdminCreateUser(req, res, next) {
  const fullName = normalizeString(req.body?.fullName ?? req.body?.name);
  if (!fullName || fullName.length < 2 || fullName.length > 120) {
    return next(
      new AppError("Full name must be between 2 and 120 characters.", 400),
    );
  }

  const { valid, phone } = parseOptionalPhone(req.body?.phone, next);
  if (!valid) return;

  const email = assertValidEmail(req.body?.email, next);
  if (!email) return;

  if (!assertValidPassword(req.body?.password, "Password", next)) return;

  const rawRole = normalizeString(req.body?.role ?? req.body?.roleName).toLowerCase();
  const roleName = rawRole || DEFAULT_SELF_REGISTER_ROLE;
  if (!VALID_ROLE_NAMES.has(roleName)) {
    return next(
      new AppError(
        `Invalid role. Allowed values: ${[...VALID_ROLE_NAMES].join(", ")}.`,
        400,
      ),
    );
  }

  req.validatedBody = {
    fullName,
    email,
    password: req.body.password,
    phone,
    roleName,
  };
  return next();
}

/**
 * Validate PATCH /api/auth/users/:id/role payload.
 */
export function validateAdminUpdateRole(req, res, next) {
  const roleName = normalizeString(req.body?.role ?? req.body?.roleName).toLowerCase();
  if (!roleName || !VALID_ROLE_NAMES.has(roleName)) {
    return next(
      new AppError(
        `Valid role is required. Allowed values: ${[...VALID_ROLE_NAMES].join(", ")}.`,
        400,
      ),
    );
  }

  req.validatedBody = { roleName };
  return next();
}

/**
 * Validate PATCH /api/auth/users/:id/status payload.
 */
export function validateAdminUpdateStatus(req, res, next) {
  const isActive = req.body?.isActive;
  if (typeof isActive !== "boolean") {
    return next(new AppError("Field 'isActive' must be a boolean.", 400));
  }

  req.validatedBody = { isActive };
  return next();
}
