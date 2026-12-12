/**
 * Lock and retrieve an invitation row by its SHA-256 token hash.
 */
export async function findInvitationByTokenHashForUpdate(tokenHash, connection) {
  const [rows] = await connection.execute(
    `SELECT id, company_id, email, role_id, expires_at, status
     FROM invitations
     WHERE token_hash = ?
     LIMIT 1
     FOR UPDATE`,
    [tokenHash],
  );
  return rows[0] || null;
}

/**
 * Create an active company membership record inside a transaction.
 */
export async function createCompanyMembership(
  { userId, companyId, roleId, projectId = null },
  connection,
) {
  await connection.execute(
    `INSERT INTO company_memberships
     (user_id, company_id, role_id, project_id, status)
     VALUES (?, ?, ?, ?, 'ACTIVE')`,
    [userId, companyId, roleId, projectId],
  );
}

/**
 * Mark an invitation as accepted inside a transaction.
 */
export async function markInvitationAccepted(invitationId, connection) {
  await connection.execute(
    `UPDATE invitations
     SET status = 'ACCEPTED', accepted_at = NOW()
     WHERE id = ?`,
    [invitationId],
  );
}
