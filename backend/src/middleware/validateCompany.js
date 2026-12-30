import AppError from "../utils/AppError.js";
import { ROLES } from "../constants/roles.js";

const VALID_INVITATION_ROLES = new Set(
  Object.values(ROLES).filter((role) => role !== ROLES.ADMINISTRATOR),
);
const VALID_COMPANY_STATUSES = new Set(["PENDING", "APPROVED", "SUSPENDED"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCreateCompany(req, res, next) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  const status = req.body?.status
    ? String(req.body.status).trim().toUpperCase()
    : "PENDING";

  if (name.length < 2 || name.length > 150) {
    return next(new AppError("Company name must be between 2 and 150 characters.", 400));
  }
  if (!/^[A-Za-z0-9 _-]{2,50}$/.test(code)) {
    return next(
      new AppError(
        "Company code must be 2-50 characters and contain only letters, numbers, spaces, underscores, or hyphens.",
        400,
      ),
    );
  }
  if (!VALID_COMPANY_STATUSES.has(status)) {
    return next(
      new AppError(
        "Invalid status. Allowed values: PENDING, APPROVED, SUSPENDED.",
        400,
      ),
    );
  }

  req.validatedBody = { name, code, status };
  return next();
}

export function validateCreateInvitation(req, res, next) {
  const email =
    typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const roleName = String(req.body?.roleName ?? req.body?.role_name ?? "")
    .trim()
    .toLowerCase();
  const rawExpires =
    req.body?.expiresInDays ?? req.body?.expires_in_days ?? 7;
  const expiresInDays = rawExpires === "" ? 7 : Number(rawExpires);

  if (!email || email.length > 150 || !EMAIL_REGEX.test(email)) {
    return next(new AppError("Please provide a valid email address.", 400));
  }
  if (roleName === ROLES.ADMINISTRATOR) {
    return next(
      new AppError(
        "Administrator is a system role and cannot be assigned through company invitations.",
        400,
      ),
    );
  }
  if (!VALID_INVITATION_ROLES.has(roleName)) {
    return next(
      new AppError(
        `Invalid role. Allowed values: ${[...VALID_INVITATION_ROLES].join(", ")}.`,
        400,
      ),
    );
  }
  if (
    !Number.isInteger(expiresInDays) ||
    expiresInDays < 1 ||
    expiresInDays > 30
  ) {
    return next(
      new AppError("expiresInDays must be an integer between 1 and 30.", 400),
    );
  }

  req.validatedBody = {
    email,
    roleName,
    expiresInDays,
    ...(req.body?.company_id !== undefined
      ? { company_id: req.body.company_id }
      : {}),
  };
  return next();
}
