/**
 * Custom application error carrying an HTTP status code.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

const PG_ERROR_MAP = {
  "23505": { statusCode: 409, message: "A record with that value already exists." },
  "23503": { statusCode: 400, message: "Referenced record does not exist." },
  "23502": { statusCode: 400, message: "A required field is missing." },
  "22P02": { statusCode: 400, message: "Invalid input format." }
};

/**
 * Centralized Express error-handling middleware.
 */
export default function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal server error";

  if (err instanceof SyntaxError && statusCode === 400 && "body" in err) {
    message = "Invalid JSON payload.";
  } else if (err.code && PG_ERROR_MAP[err.code]) {
    statusCode = PG_ERROR_MAP[err.code].statusCode;
    message = PG_ERROR_MAP[err.code].message;
  }

  if (statusCode >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  const payload = {
    success: false,
    message
  };

  if (process.env.NODE_ENV === "development" && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
