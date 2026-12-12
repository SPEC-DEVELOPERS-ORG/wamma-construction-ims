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

const MYSQL_ERROR_MAP = {
  ER_DUP_ENTRY: { statusCode: 409, message: "A record with that value already exists." },
  1062: { statusCode: 409, message: "A record with that value already exists." },
  ER_NO_REFERENCED_ROW_2: { statusCode: 400, message: "Referenced record does not exist." },
  1452: { statusCode: 400, message: "Referenced record does not exist." },
  ER_ROW_IS_REFERENCED_2: { statusCode: 400, message: "Record is referenced by other records." },
  1451: { statusCode: 400, message: "Record is referenced by other records." },
  ER_BAD_NULL_ERROR: { statusCode: 400, message: "A required field is missing." },
  1048: { statusCode: 400, message: "A required field is missing." },
  ER_NO_DEFAULT_FOR_FIELD: { statusCode: 400, message: "A required field is missing." },
  1364: { statusCode: 400, message: "A required field is missing." },
  ER_TRUNCATED_WRONG_VALUE: { statusCode: 400, message: "Invalid input format." },
  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: { statusCode: 400, message: "Invalid input format." },
  1265: { statusCode: 400, message: "Invalid input format." },
  1366: { statusCode: 400, message: "Invalid input format." },
  ER_DATA_TOO_LONG: { statusCode: 400, message: "Input value is too long." },
  1406: { statusCode: 400, message: "Input value is too long." },
  ER_CHECK_CONSTRAINT_VIOLATED: { statusCode: 400, message: "Input violates a database constraint." },
  3819: { statusCode: 400, message: "Input violates a database constraint." }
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
  } else if (err.code && MYSQL_ERROR_MAP[err.code]) {
    statusCode = MYSQL_ERROR_MAP[err.code].statusCode;
    message = MYSQL_ERROR_MAP[err.code].message;
  } else if (err.errno && MYSQL_ERROR_MAP[err.errno]) {
    statusCode = MYSQL_ERROR_MAP[err.errno].statusCode;
    message = MYSQL_ERROR_MAP[err.errno].message;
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
