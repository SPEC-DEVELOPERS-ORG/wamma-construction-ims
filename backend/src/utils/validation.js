import AppError from "./AppError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse a positive integer ID or throw 400 Bad Request.
 */
export function parsePositiveInt(value, fieldName = "id") {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(`${fieldName} must be a positive integer.`, 400);
  }
  return parsed;
}

/**
 * Parse an optional positive integer (allowing null/undefined/empty string).
 */
export function parseOptionalPositiveInt(value, fieldName) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return parsePositiveInt(value, fieldName);
}

/**
 * Trim and validate a required non-empty string with max length.
 */
export function parseRequiredString(value, fieldName, { min = 1, max = 255 } = {}) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(`${fieldName} is required.`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new AppError(
      `${fieldName} must be between ${min} and ${max} characters.`,
      400,
    );
  }
  return trimmed;
}

/**
 * Trim an optional string, returning undefined if omitted or null if cleared.
 */
export function parseOptionalString(value, fieldName, { max = 5000 } = {}) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new AppError(`${fieldName} must be a string.`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new AppError(`${fieldName} must not exceed ${max} characters.`, 400);
  }
  return trimmed === "" ? null : trimmed;
}

/**
 * Validate YYYY-MM-DD calendar date format.
 */
export function isValidDateString(value) {
  if (typeof value !== "string" || !DATE_REGEX.test(value.trim())) {
    return false;
  }
  const trimmed = value.trim();
  const date = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(trimmed);
}

export function parseRequiredDate(value, fieldName) {
  if (!isValidDateString(value)) {
    throw new AppError(`${fieldName} must be a valid date in YYYY-MM-DD format.`, 400);
  }
  return value.trim();
}

export function parseOptionalDate(value, fieldName) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return parseRequiredDate(value, fieldName);
}

export function parseRequiredEmail(value, fieldName = "email", max = 255) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(`${fieldName} is required.`, 400);
  }
  const normalized = value.trim().toLowerCase();
  if (normalized.length > max || !EMAIL_REGEX.test(normalized)) {
    throw new AppError(`Please provide a valid ${fieldName}.`, 400);
  }
  return normalized;
}

export function validateEnumValue(value, allowedSet, fieldName) {
  const normalized = typeof value === "string" ? value.trim() : value;
  if (!allowedSet.has(normalized)) {
    throw new AppError(
      `Invalid ${fieldName}. Allowed values: ${[...allowedSet].join(", ")}.`,
      400,
    );
  }
  return normalized;
}

export function parseNumberInRange(
  value,
  fieldName,
  { min = 0, max = Number.MAX_SAFE_INTEGER, integer = false } = {},
) {
  const parsed = Number(value);
  if (
    value === "" ||
    value === null ||
    Number.isNaN(parsed) ||
    !Number.isFinite(parsed) ||
    (integer && !Number.isInteger(parsed)) ||
    parsed < min ||
    parsed > max
  ) {
    throw new AppError(
      `${fieldName} must be ${integer ? "an integer" : "a number"} between ${min} and ${max}.`,
      400,
    );
  }
  return parsed;
}

/**
 * Express param validator middleware for positive integer route params.
 */
export function validateIdParam(...paramNames) {
  return (req, res, next) => {
    try {
      for (const paramName of paramNames) {
        req.params[paramName] = String(
          parsePositiveInt(req.params[paramName], paramName),
        );
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
