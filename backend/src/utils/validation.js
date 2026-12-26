import AppError from "./AppError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SEARCH_LENGTH = 100;

/**
 * Parse a strict positive integer ID (rejects booleans, floats, arrays, scientific notation).
 */
export function parsePositiveInt(value, fieldName = "id") {
  if (typeof value === "boolean" || (typeof value === "object" && value !== null)) {
    throw new AppError(`${fieldName} must be a positive integer.`, 400);
  }
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new AppError(`${fieldName} must be a positive integer.`, 400);
    }
    return value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
      throw new AppError(`${fieldName} must be a positive integer.`, 400);
    }
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      throw new AppError(`${fieldName} must be a positive integer.`, 400);
    }
    return parsed;
  }
  throw new AppError(`${fieldName} must be a positive integer.`, 400);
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
 * Validate a search query string (prevents HPP arrays and unbounded LIKE strings).
 */
export function parseSearchQuery(value, fieldName = "search", { max = MAX_SEARCH_LENGTH } = {}) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") {
    throw new AppError(`Query parameter '${fieldName}' must be a string.`, 400);
  }
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > max) {
    throw new AppError(
      `Query parameter '${fieldName}' must not exceed ${max} characters.`,
      400,
    );
  }
  return trimmed;
}

/**
 * Parse an optional boolean query parameter ('true' / 'false' / boolean).
 */
export function parseOptionalBooleanQuery(value, fieldName, defaultValue = undefined) {
  if (value === undefined || value === "") return defaultValue;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true") return true;
    if (normalized === "false") return false;
  }
  throw new AppError(
    `Query parameter '${fieldName}' must be 'true' or 'false'.`,
    400,
  );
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

/**
 * Normalize a Date object or YYYY-MM-DD string to a YYYY-MM-DD string for safe comparison.
 */
export function toDateOnlyString(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  const str = String(value).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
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

export function validateEnumValue(value, allowedSet, fieldName, { lowercase = false } = {}) {
  if (typeof value !== "string") {
    throw new AppError(
      `Invalid ${fieldName}. Allowed values: ${[...allowedSet].join(", ")}.`,
      400,
    );
  }
  const trimmed = value.trim();
  const normalized = lowercase ? trimmed.toLowerCase() : trimmed;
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
  if (typeof value === "boolean" || (typeof value === "object" && value !== null)) {
    throw new AppError(
      `${fieldName} must be ${integer ? "an integer" : "a number"} between ${min} and ${max}.`,
      400,
    );
  }
  if (typeof value === "string" && !value.trim()) {
    throw new AppError(
      `${fieldName} must be ${integer ? "an integer" : "a number"} between ${min} and ${max}.`,
      400,
    );
  }
  const parsed = Number(value);
  if (
    value === undefined ||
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
 * Validate an optional date range (start <= end).
 */
export function assertDateOrder(startDate, endDate, startLabel, endLabel) {
  const start = toDateOnlyString(startDate);
  const end = toDateOnlyString(endDate);
  if (start && end && end < start) {
    throw new AppError(
      `${endLabel} must be greater than or equal to ${startLabel}.`,
      400,
    );
  }
}

/**
 * Merge URL :projectId with request body for nested project resources,
 * rejecting mismatched body project_id with 400.
 */
export function resolveNestedProjectPayload(req) {
  if (!req.params?.projectId) {
    return req.body;
  }
  const paramProjectId = Number(req.params.projectId);
  if (
    req.body?.project_id !== undefined &&
    req.body?.project_id !== null &&
    req.body?.project_id !== "" &&
    Number(req.body.project_id) !== paramProjectId
  ) {
    throw new AppError("Body project_id does not match URL projectId.", 400);
  }
  return {
    ...req.body,
    project_id: paramProjectId,
  };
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
