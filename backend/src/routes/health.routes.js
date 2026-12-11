import { Router } from "express";
import { checkDatabaseConnection } from "../config/database.js";
import { AppError } from "../middleware/errorHandler.js";

const router = Router();

/**
 * GET /api/health
 * Basic API liveness check.
 */
router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    status: "ok",
    message: "Wamma Construction IMS API is running",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

/**
 * GET /api/health/db
 * MySQL database connectivity check.
 */
router.get("/db", async (req, res, next) => {
  try {
    const dbInfo = await checkDatabaseConnection();

    res.status(200).json({
      success: true,
      status: "ok",
      message: "MySQL database connection is healthy",
      database: dbInfo.database_name,
      serverTime: dbInfo.server_time,
      version: dbInfo.version,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    const dbError = new AppError("Database connection failed", 503);
    dbError.cause = err;
    next(dbError);
  }
});

export default router;
