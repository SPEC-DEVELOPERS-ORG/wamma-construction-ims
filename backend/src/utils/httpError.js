import AppError from "./AppError.js";

export function httpError(status, message) {
  return new AppError(message, status);
}
