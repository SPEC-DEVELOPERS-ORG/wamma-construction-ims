import AppError from "../utils/AppError.js";

/**
 * Ensure request body is a JSON object (and non-empty for updates).
 */
export function requireBody({ nonEmpty = false } = {}) {
  return (req, res, next) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return next(new AppError("Request body must be a JSON object.", 400));
    }
    if (nonEmpty && Object.keys(body).length === 0) {
      return next(new AppError("At least one field must be provided for update.", 400));
    }
    return next();
  };
}
