import db from "../config/database.js";
import { ROLES, ROLE_DESCRIPTIONS } from "../constants/roles.js";

/**
 * Idempotently ensure the 4 Week 1 core roles exist in `roles`.
 * Allows auth to work immediately on a fresh schema.sql database.
 */
export async function ensureCoreRolesSeeded(executor = db) {
  const coreRoles = Object.values(ROLES);
  const placeholders = coreRoles.map(() => "(?, ?)").join(", ");
  const params = coreRoles.flatMap((roleName) => [
    roleName,
    ROLE_DESCRIPTIONS[roleName] || null,
  ]);

  await executor.execute(
    `INSERT IGNORE INTO roles (name, description) VALUES ${placeholders}`,
    params,
  );
}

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
