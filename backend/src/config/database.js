import "./env.js";
import mysql from "mysql2/promise";

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "wamma_construction_ims",
  charset: "utf8mb4",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 5000
});

/**
 * Execute a parameterized SQL query using the shared MySQL connection pool.
 * Use `?` placeholders in the SQL string and pass values in `params`.
 * Reads resolve to the row array; writes resolve to a ResultSetHeader.
 */
export async function query(sql, params = []) {
  const [rows, fields] = await pool.query(sql, params);
  return { rows, fields };
}

/**
 * Verify MySQL connectivity and return basic server metadata.
 */
export async function checkDatabaseConnection() {
  const [rows] = await pool.query(
    "SELECT DATABASE() AS database_name, NOW() AS server_time, VERSION() AS version"
  );
  return rows[0];
}

export default pool;
