import "./config/env.js";
import app from "./app.js";
import pool, { checkDatabaseConnection } from "./config/database.js";

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, async () => {
  console.log(`Server running at http://localhost:${PORT}`);

  try {
    const dbInfo = await checkDatabaseConnection();
    console.log(`Connected to PostgreSQL database: ${dbInfo.database_name}`);
  } catch (err) {
    console.warn(`PostgreSQL connection check failed on startup: ${err.message}`);
  }
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully`);
  server.close(async () => {
    try {
      await pool.end();
    } catch (err) {
      console.error("Error closing PostgreSQL pool:", err.message);
    }
    process.exit(0);
  });
}

["SIGINT", "SIGTERM"].forEach((signal) => {
  process.on(signal, () => shutdown(signal));
});
