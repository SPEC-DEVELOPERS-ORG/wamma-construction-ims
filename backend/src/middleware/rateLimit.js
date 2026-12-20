import { rateLimit } from "express-rate-limit";

/**
 * Factory for Express rate limiters returning the project's standard JSON error envelope.
 */
export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = "Too many requests. Please try again later.",
  skip,
} = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    ...(skip ? { skip } : {}),
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });
}

/**
 * General API rate limiter applied to /api (excludes health checks and Swagger docs).
 */
export const apiRateLimiter = createRateLimiter({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 200,
  message: "Too many API requests from this IP. Please try again later.",
  skip: (req) =>
    req.path === "/health" ||
    req.path === "/health/db" ||
    req.path === "/docs" ||
    req.path.startsWith("/docs/") ||
    req.path === "/docs.json",
});

/**
 * Strict rate limiter for brute-force sensitive authentication endpoints.
 */
export const authRateLimiter = createRateLimiter({
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  message: "Too many authentication attempts. Please try again later.",
});

/**
 * Dedicated rate limiter for privileged administrator user-management endpoints.
 */
export const adminRateLimiter = createRateLimiter({
  windowMs: Number(process.env.ADMIN_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.ADMIN_RATE_LIMIT_MAX) || 60,
  message: "Too many administrative requests. Please slow down and try again.",
});
