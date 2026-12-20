const revokedTokens = new Map(); // jti -> expiresAtMs
const userTokenVersions = new Map(); // userId -> integer version
const failedLoginAttempts = new Map(); // email -> { count, firstAttemptAt, lockedUntil }

const MAX_FAILED_ATTEMPTS = Number(process.env.AUTH_MAX_FAILED_LOGINS) || 5;
const FAILURE_WINDOW_MS = Number(process.env.AUTH_LOCKOUT_WINDOW_MS) || 15 * 60 * 1000;
const LOCKOUT_DURATION_MS = Number(process.env.AUTH_LOCKOUT_DURATION_MS) || 15 * 60 * 1000;

function pruneExpiredTokens(now = Date.now()) {
  for (const [jti, expiresAt] of revokedTokens.entries()) {
    if (expiresAt <= now) {
      revokedTokens.delete(jti);
    }
  }
}

/**
 * Revoke a single JWT by its jti until its natural expiration.
 */
export function revokeToken(jti, expSeconds) {
  if (!jti) return;
  pruneExpiredTokens();
  const expiresAtMs = expSeconds
    ? Number(expSeconds) * 1000
    : Date.now() + 24 * 60 * 60 * 1000;
  revokedTokens.set(String(jti), expiresAtMs);
}

/**
 * Check whether a JWT jti has been revoked.
 */
export function isTokenRevoked(jti) {
  if (!jti) return false;
  const expiresAt = revokedTokens.get(String(jti));
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    revokedTokens.delete(String(jti));
    return false;
  }
  return true;
}

/**
 * Get the current token version for a user.
 */
export function getUserTokenVersion(userId) {
  if (userId === undefined || userId === null) return 0;
  return userTokenVersions.get(String(userId)) || 0;
}

/**
 * Increment a user's token version, invalidating all previously issued JWTs.
 */
export function bumpUserTokenVersion(userId) {
  if (userId === undefined || userId === null) return 0;
  const key = String(userId);
  const nextVersion = (userTokenVersions.get(key) || 0) + 1;
  userTokenVersions.set(key, nextVersion);
  return nextVersion;
}

/**
 * Check if an email is currently locked out due to repeated failed logins.
 */
export function checkLoginLockout(email) {
  const key = String(email || "").trim().toLowerCase();
  const entry = failedLoginAttempts.get(key);
  if (!entry) return { locked: false, retryAfterSeconds: 0 };

  const now = Date.now();
  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }

  if (entry.lockedUntil && entry.lockedUntil <= now) {
    failedLoginAttempts.delete(key);
  }
  return { locked: false, retryAfterSeconds: 0 };
}

/**
 * Record a failed login attempt for an email and apply temporary lockout after threshold.
 */
export function recordFailedLogin(email) {
  const key = String(email || "").trim().toLowerCase();
  const now = Date.now();
  const existing = failedLoginAttempts.get(key);

  if (!existing || now - existing.firstAttemptAt > FAILURE_WINDOW_MS) {
    failedLoginAttempts.set(key, {
      count: 1,
      firstAttemptAt: now,
      lockedUntil: null,
    });
    return;
  }

  existing.count += 1;
  if (existing.count >= MAX_FAILED_ATTEMPTS) {
    existing.lockedUntil = now + LOCKOUT_DURATION_MS;
  }
  failedLoginAttempts.set(key, existing);
}

/**
 * Clear failed login counter after successful authentication.
 */
export function clearFailedLogins(email) {
  const key = String(email || "").trim().toLowerCase();
  failedLoginAttempts.delete(key);
}

/**
 * Reset all in-memory security state (for tests).
 */
export function resetSecurityState() {
  revokedTokens.clear();
  userTokenVersions.clear();
  failedLoginAttempts.clear();
}
