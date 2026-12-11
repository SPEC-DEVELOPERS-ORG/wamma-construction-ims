import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import db from "../config/database.js";

// Generate an access token.
// Company role is included only after a company has been selected.
const generateToken = (userId, companyId = null) => {
  return jwt.sign(
    {
      sub: String(userId),
      companyId: companyId ? String(companyId) : null,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "15m" },
  );
};

// POST /api/auth/login
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const [users] = await db.execute(
      `SELECT id, name, email, password, status
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email.trim().toLowerCase()],
    );

    if (users.length === 0) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const user = users[0];

    if (user.status !== "ACTIVE") {
      return res.status(403).json({
        message: "Your account is not active.",
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const [adminRows] = await db.execute(
      `SELECT user_id
       FROM system_admins
       WHERE user_id = ?
       LIMIT 1`,
      [user.id],
    );

    const [memberships] = await db.execute(
      `SELECT
         cm.company_id,
         c.name AS company_name,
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
      [user.id],
    );

    // Initial token identifies the user, but does not grant
    // access to any particular company's data.
    const token = generateToken(user.id);

    return res.status(200).json({
      message: "Login successful.",
      accessToken: token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        isSystemAdmin: adminRows.length > 0,
      },
      memberships,
      requiresCompanySelection: memberships.length > 0,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/select-company
export const selectCompany = async (req, res, next) => {
  try {
    const { companyId } = req.body;
    const userId = req.user.id;

    if (!companyId) {
      return res.status(400).json({
        message: "Company ID is required.",
      });
    }

    const [memberships] = await db.execute(
      `SELECT
         cm.company_id,
         c.name AS company_name,
         cm.role_id,
         r.name AS role_name,
         cm.project_id
       FROM company_memberships cm
       JOIN companies c ON c.id = cm.company_id
       JOIN roles r ON r.id = cm.role_id
       WHERE cm.user_id = ?
         AND cm.company_id = ?
         AND cm.status = 'ACTIVE'
         AND c.status = 'APPROVED'
       LIMIT 1`,
      [userId, companyId],
    );

    if (memberships.length === 0) {
      return res.status(403).json({
        message: "You do not have active access to this company.",
      });
    }

    const membership = memberships[0];

    const token = generateToken(userId, membership.company_id);

    return res.status(200).json({
      message: "Company selected successfully.",
      accessToken: token,
      activeCompany: membership,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/accept-invitation
export const acceptInvitation = async (req, res, next) => {
  let connection;

  try {
    const { token, name, password } = req.body;

    if (!token || !name || !password) {
      return res.status(400).json({
        message: "Invitation token, name, and password are required.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters.",
      });
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [invitations] = await connection.execute(
      `SELECT id, company_id, email, role_id, expires_at, status
       FROM invitations
       WHERE token_hash = ?
       LIMIT 1
       FOR UPDATE`,
      [tokenHash],
    );

    if (invitations.length === 0) {
      await connection.rollback();
      return res.status(400).json({
        message: "Invalid invitation.",
      });
    }

    const invitation = invitations[0];

    if (
      invitation.status !== "PENDING" ||
      new Date(invitation.expires_at) <= new Date()
    ) {
      await connection.rollback();
      return res.status(400).json({
        message: "This invitation has expired or has already been used.",
      });
    }

    const [existingUsers] = await connection.execute(
      `SELECT id, email FROM users WHERE email = ? LIMIT 1`,
      [invitation.email],
    );

    let userId;

    if (existingUsers.length > 0) {
      // Reuse the global account if this email already belongs
      // to an existing user. Do not overwrite their password.
      userId = existingUsers[0].id;
    } else {
      const passwordHash = await bcrypt.hash(password, 12);

      const [userResult] = await connection.execute(
        `INSERT INTO users (name, email, password, status)
         VALUES (?, ?, ?, 'ACTIVE')`,
        [name.trim(), invitation.email, passwordHash],
      );

      userId = userResult.insertId;
    }

    await connection.execute(
      `INSERT INTO company_memberships
       (user_id, company_id, role_id, project_id, status)
       VALUES (?, ?, ?, NULL, 'ACTIVE')`,
      [userId, invitation.company_id, invitation.role_id],
    );

    await connection.execute(
      `UPDATE invitations
       SET status = 'ACCEPTED', accepted_at = NOW()
       WHERE id = ?`,
      [invitation.id],
    );

    await connection.commit();

    return res.status(201).json({
      message: "Invitation accepted. You can now log in.",
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    next(error);
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// GET /api/auth/me
export const getMe = async (req, res, next) => {
  try {
    const [users] = await db.execute(
      `SELECT id, name, email, status
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [req.user.id],
    );

    if (users.length === 0 || users[0].status !== "ACTIVE") {
      return res.status(401).json({
        message: "Account is unavailable.",
      });
    }

    const [memberships] = await db.execute(
      `SELECT
         cm.company_id,
         c.name AS company_name,
         cm.role_id,
         r.name AS role_name,
         cm.project_id
       FROM company_memberships cm
       JOIN companies c ON c.id = cm.company_id
       JOIN roles r ON r.id = cm.role_id
       WHERE cm.user_id = ?
         AND cm.status = 'ACTIVE'
         AND c.status = 'APPROVED'`,
      [req.user.id],
    );

    const [admins] = await db.execute(
      `SELECT user_id FROM system_admins WHERE user_id = ? LIMIT 1`,
      [req.user.id],
    );

    return res.status(200).json({
      user: users[0],
      isSystemAdmin: admins.length > 0,
      activeCompanyId: req.user.companyId,
      memberships,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/logout
export const logout = async (req, res) => {
  // With stateless JWT access tokens, the client must delete
  // its token. Immediate server-side revocation needs a
  // token blacklist or a token-version mechanism.
  return res.status(200).json({
    message: "Logged out. Please discard your access token.",
  });
};
