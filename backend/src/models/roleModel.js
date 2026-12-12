import db from "../config/database.js";

/**
 * Fetch all defined roles ordered by ID.
 */
export async function findAllRoles(executor = db) {
  const [rows] = await executor.execute(
    `SELECT id, name, description, created_at
     FROM roles
     ORDER BY id ASC`,
  );
  return rows;
}

/**
 * Find a role by its canonical lowercase name.
 */
export async function findRoleByName(name, executor = db) {
  const [rows] = await executor.execute(
    `SELECT id, name, description
     FROM roles
     WHERE LOWER(name) = LOWER(?)
     LIMIT 1`,
    [name.trim()],
  );
  return rows[0] || null;
}

/**
 * Find a role by primary key ID.
 */
export async function findRoleById(id, executor = db) {
  const [rows] = await executor.execute(
    `SELECT id, name, description
     FROM roles
     WHERE id = ?
     LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}
