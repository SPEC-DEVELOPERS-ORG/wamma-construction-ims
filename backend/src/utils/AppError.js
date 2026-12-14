/**
 * Operational HTTP error compatible with the shared errorHandler middleware.
 */
export default class AppError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.statusCode = status;
  }
}
