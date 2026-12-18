import db from "../config/database.js";

/**
 * Lookup a user by email including password_hash for authentication only.
 */
export async function findUserByEmail(email, executor = db) {
  const [rows] = await executor.execute(
    `SELECT
       u.id,
       u.role_id,
       u.employee_id,
       r.name AS role_name,
       u.full_name,
       u.username,
       u.email,
       u.password_hash,
       u.phone,
       u.is_active,
       u.last_login,
       u.created_at,
       u.updated_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.email = ?
     LIMIT 1`,
    [email.trim().toLowerCase()],
  );
  return rows[0] || null;
}

/**
 * Lookup a user's safe profile fields (never exposes password_hash).
 */
export async function findUserById(id, executor = db) {
  const [rows] = await executor.execute(
    `SELECT
       u.id,
       u.role_id,
       u.employee_id,
       r.name AS role_name,
       u.full_name,
       u.username,
       u.email,
       u.phone,
       u.is_active,
       u.last_login,
       u.created_at,
       u.updated_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.id = ?
     LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Lookup minimal credentials for password verification during password change.
 */
export async function findUserCredentialsById(id, executor = db) {
  const [rows] = await executor.execute(
    `SELECT id, password_hash, is_active
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Insert a new user record into the `users` table.
 */
export async function createUser(
  {
    roleId,
    employeeId = null,
    fullName,
    username = null,
    email,
    passwordHash,
    phone = null,
    isActive = 1,
  },
  executor = db,
) {
  const [result] = await executor.execute(
    `INSERT INTO users (role_id, employee_id, full_name, username, email, password_hash, phone, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      roleId,
      employeeId,
      fullName.trim(),
      username ? username.trim().toLowerCase() : null,
      email.trim().toLowerCase(),
      passwordHash,
      phone,
      isActive,
    ],
  );
  return result.insertId;
}

/**
 * Record the user's latest successful login timestamp.
 */
export async function updateLastLogin(userId, executor = db) {
  try {
    await executor.execute(
      `UPDATE users
       SET last_login = NOW()
       WHERE id = ?`,
      [userId],
    );
  } catch (error) {
    if (error.code === "ER_BAD_FIELD_ERROR") {
      return;
    }
    throw error;
  }
}

/**
 * Update a user's password hash.
 */
export async function updatePasswordHash(userId, passwordHash, executor = db) {
  const [result] = await executor.execute(
    `UPDATE users
     SET password_hash = ?
     WHERE id = ?`,
    [passwordHash, userId],
  );
  return result.affectedRows > 0;
}

/**
 * Check whether a user is a platform-level system admin.
 */
export async function isSystemAdmin(userId, executor = db) {
  try {
    const [rows] = await executor.execute(
      `SELECT user_id
       FROM system_admins
       WHERE user_id = ?
       LIMIT 1`,
      [userId],
    );
    return rows.length > 0;
  } catch (error) {
    if (error.code === "ER_NO_SUCH_TABLE") {
      return false;
    }
    throw error;
  }
}

/**
 * Fetch active memberships in approved companies for a user.
 */
export async function findActiveMembershipsByUserId(userId, executor = db) {
  try {
    const [rows] = await executor.execute(
      `SELECT
         cm.company_id,
         c.name AS company_name,
         c.code AS company_code,
         cm.role_id,
         r.name AS role_name,
         cm.project_id,
         cm.status AS membership_status
       FROM company_memberships cm
       JOIN companies c ON c.id = cm.company_id
       JOIN roles r ON r.id = cm.role_id
       WHERE cm.user_id = ?
         AND cm.status = 'ACTIVE'
         AND c.status = 'APPROVED'`,
      [userId],
    );
    return rows;
  } catch (error) {
    if (error.code === "ER_NO_SUCH_TABLE") {
      return [];
    }
    throw error;
  }
}

/**
 * Fetch a user's single active membership for a specific approved company.
 */
export async function findActiveMembershipForCompany(
  userId,
  companyId,
  executor = db,
) {
  const [rows] = await executor.execute(
    `SELECT
       cm.company_id,
       c.name AS company_name,
       c.code AS company_code,
       cm.role_id,
       r.name AS role_name,
       cm.project_id
     FROM company_memberships cm
     JOIN users u ON u.id = cm.user_id
     JOIN companies c ON c.id = cm.company_id
     JOIN roles r ON r.id = cm.role_id
     WHERE cm.user_id = ?
       AND cm.company_id = ?
       AND u.is_active = 1
       AND cm.status = 'ACTIVE'
       AND c.status = 'APPROVED'
     LIMIT 1`,
    [userId, companyId],
  );
  return rows[0] || null;
}
