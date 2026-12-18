import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(currentDir, "../../.env");

dotenv.config({ path: envPath, quiet: true });

export const DEFAULT_CORS_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
];

/**
 * Normalize an origin string by trimming whitespace and removing trailing slashes.
 */
export function normalizeOrigin(origin) {
  return String(origin || "")
    .trim()
    .replace(/\/+$/, "");
}

/**
 * Parse comma-separated CORS origins from env (or fall back to local frontend/dashboard).
 */
export function parseCorsOrigins(raw = process.env.CORS_ORIGINS) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return [...DEFAULT_CORS_ORIGINS];
  }

  return String(raw)
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);
}

/**
 * Read current normalized environment configuration.
 */
export function getEnvConfig() {
  const nodeEnv = (process.env.NODE_ENV || "development").trim();
  return {
    port: Number(process.env.PORT) || 5000,
    nodeEnv,
    isProduction: nodeEnv === "production",
    db: {
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "",
      name: process.env.DB_NAME || "wamma_construction_ims",
    },
    jwt: {
      secret: process.env.JWT_SECRET || "",
      expiresIn: process.env.JWT_EXPIRES_IN || "15m",
    },
    corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  };
}

/**
 * Validate required runtime environment variables on server startup.
 * Throws in production when critical secrets are absent; warns in development.
 */
export function validateStartupEnv(logger = console) {
  const config = getEnvConfig();

  if (!config.jwt.secret) {
    if (config.isProduction) {
      throw new Error(
        "Missing required environment variable JWT_SECRET in production.",
      );
    }
    logger.warn?.(
      "[env] JWT_SECRET is not set. Auth token signing/verification will fail until configured in backend/.env.",
    );
  } else if (config.isProduction && config.jwt.secret.length < 32) {
    throw new Error(
      "JWT_SECRET must be at least 32 characters long in production.",
    );
  }

  if (config.isProduction && (!config.db.name || !config.db.user)) {
    throw new Error(
      "Missing required MySQL environment variables (DB_USER / DB_NAME) in production.",
    );
  }

  return config;
}
