import { getEnvConfig, validateStartupEnv } from "./config/env.js";
import app from "./app.js";
import pool, { checkDatabaseConnection } from "./config/database.js";

const { port: PORT } = validateStartupEnv();

const server = app.listen(PORT, async () => {
  const { nodeEnv } = getEnvConfig();
  console.log(`Server running at http://localhost:${PORT} (${nodeEnv})`);

  try {
    const dbInfo = await checkDatabaseConnection();
    console.log(`Connected to MySQL database: ${dbInfo.database_name}`);
  } catch (err) {
    console.warn(`MySQL connection check failed on startup: ${err.message}`);
  }
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully`);
  server.close(async () => {
    try {
      await pool.end();
    } catch (err) {
      console.error("Error closing MySQL pool:", err.message);
    }
    process.exit(0);
  });
}

["SIGINT", "SIGTERM"].forEach((signal) => {
  process.on(signal, () => shutdown(signal));
});
