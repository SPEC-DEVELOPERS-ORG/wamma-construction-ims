import path from "node:path";
import { pathToFileURL } from "node:url";
import bcrypt from "bcryptjs";
import "../config/env.js";
import defaultDb from "../config/database.js";
import { ROLES } from "../constants/roles.js";
import { ensureCoreRolesSeeded, findAllRoles } from "../models/roleModel.js";

const BCRYPT_ROUNDS = 12;

export const DEFAULT_DEMO_COMPANY = Object.freeze({
  name: "Wamma Construction PLC",
  code: "WAMMA-HQ",
  status: "APPROVED",
});

export function getSeedConfig() {
  const isProd = process.env.NODE_ENV === "production";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || (isProd ? "" : "Admin@123456");

  if (!adminPassword) {
    throw new Error(
      "SEED_ADMIN_PASSWORD must be explicitly configured when NODE_ENV=production.",
    );
  }

  const includeDemoUsers =
    process.env.SEED_DEMO_USERS !== undefined
      ? process.env.SEED_DEMO_USERS === "true"
      : !isProd;

  const demoPassword = process.env.SEED_DEMO_PASSWORD || "Demo@123456";

  return {
    admin: {
      fullName: process.env.SEED_ADMIN_NAME || "Wamma System Admin",
      username: process.env.SEED_ADMIN_USERNAME || "sysadmin",
      email: (process.env.SEED_ADMIN_EMAIL || "admin@wamma.com")
        .trim()
        .toLowerCase(),
      password: adminPassword,
      phone: process.env.SEED_ADMIN_PHONE || "+251911000001",
      role: ROLES.ADMINISTRATOR,
    },
    includeDemoUsers,
    demoUsers: [
      {
        fullName: "Dawit Tadesse",
        username: "dawit.pm",
        email: "pm@wamma.com",
        password: demoPassword,
        phone: "+251911000002",
        role: ROLES.PROJECT_MANAGER,
      },
      {
        fullName: "Samuel Bekele",
        username: "samuel.dm",
        email: "dm@wamma.com",
        password: demoPassword,
        phone: "+251911000005",
        role: ROLES.DEPARTMENT_MANAGER,
      },
      {
        fullName: "Meron Alemu",
        username: "meron.proc",
        email: "procurement@wamma.com",
        password: demoPassword,
        phone: "+251911000006",
        role: ROLES.PROCUREMENT_OFFICER,
      },
      {
        fullName: "Yohannes Girma",
        username: "yohannes.store",
        email: "storekeeper@wamma.com",
        password: demoPassword,
        phone: "+251911000007",
        role: ROLES.STOREKEEPER,
      },
      {
        fullName: "Tigist Haile",
        username: "tigist.fin",
        email: "finance@wamma.com",
        password: demoPassword,
        phone: "+251911000008",
        role: ROLES.FINANCE_OFFICER,
      },
      {
        fullName: "Hanna Tesfaye",
        username: "hanna.eng",
        email: "engineer@wamma.com",
        password: demoPassword,
        phone: "+251911000003",
        role: ROLES.ENGINEER,
      },
      {
        fullName: "Abebe Kebede",
        username: "abebe.worker",
        email: "worker@wamma.com",
        password: demoPassword,
        phone: "+251911000004",
        role: ROLES.WORKER,
      },
    ],
  };
}

async function ensureUserRecord(
  connection,
  { fullName, username, email, password, phone, roleId },
  bcryptRounds,
) {
  const normalizedEmail = email.trim().toLowerCase();
  const [existing] = await connection.execute(
    `SELECT id, role_id, username, email
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [normalizedEmail],
  );

  if (existing.length > 0) {
    return {
      id: existing[0].id,
      roleId: existing[0].role_id,
      username: existing[0].username,
      created: false,
    };
  }

  const passwordHash = await bcrypt.hash(password, bcryptRounds);
  const [result] = await connection.execute(
    `INSERT INTO users (role_id, full_name, username, email, password_hash, phone, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [roleId, fullName.trim(), username || null, normalizedEmail, passwordHash, phone || null],
  );

  return { id: result.insertId, roleId, username: username || null, created: true };
}

async function ensureCompanyRecord(connection, company, createdByUserId) {
  const [existing] = await connection.execute(
    `SELECT id, name, code, status
     FROM companies
     WHERE code = ?
     LIMIT 1`,
    [company.code],
  );

  if (existing.length > 0) {
    return { id: existing[0].id, created: false };
  }

  const [result] = await connection.execute(
    `INSERT INTO companies (name, code, status, created_by)
     VALUES (?, ?, ?, ?)`,
    [company.name, company.code, company.status, createdByUserId],
  );

  return { id: result.insertId, created: true };
}

async function ensureMembershipRecord(
  connection,
  { userId, companyId, roleId },
) {
  const [result] = await connection.execute(
    `INSERT IGNORE INTO company_memberships (user_id, company_id, role_id, status)
     VALUES (?, ?, ?, 'ACTIVE')`,
    [userId, companyId, roleId],
  );
  return result.affectedRows > 0;
}

/**
 * Idempotently seed core roles, the initial system administrator,
 * and (outside production unless explicitly enabled) demo company + users.
 */
export async function seedDatabase({
  db = defaultDb,
  bcryptRounds = BCRYPT_ROUNDS,
  config = getSeedConfig(),
  logger = console,
} = {}) {
  const connection = await db.getConnection();
  const summary = {
    rolesSeeded: 0,
    adminCreated: false,
    adminId: null,
    companyId: null,
    companyCreated: false,
    demoUsersCreated: [],
    membershipsCreated: 0,
  };

  try {
    await connection.beginTransaction();

    // 1. Roles
    await ensureCoreRolesSeeded(connection);
    const roles = await findAllRoles(connection);
    summary.rolesSeeded = roles.length;
    const roleMap = new Map(roles.map((r) => [r.name.toLowerCase(), r.id]));

    const adminRoleId = roleMap.get(config.admin.role);
    if (!adminRoleId) {
      throw new Error(`Role '${config.admin.role}' not found after seeding roles.`);
    }

    // 2. First Administrator + system_admins entry
    const adminResult = await ensureUserRecord(
      connection,
      { ...config.admin, roleId: adminRoleId },
      bcryptRounds,
    );
    summary.adminId = adminResult.id;
    summary.adminCreated = adminResult.created;

    await connection.execute(
      `INSERT IGNORE INTO system_admins (user_id) VALUES (?)`,
      [adminResult.id],
    );

    // 3. Demo company + demo users (dev/staging)
    if (config.includeDemoUsers) {
      const companyResult = await ensureCompanyRecord(
        connection,
        DEFAULT_DEMO_COMPANY,
        adminResult.id,
      );
      summary.companyId = companyResult.id;
      summary.companyCreated = companyResult.created;

      if (
        await ensureMembershipRecord(connection, {
          userId: adminResult.id,
          companyId: companyResult.id,
          roleId: adminRoleId,
        })
      ) {
        summary.membershipsCreated += 1;
      }

      for (const demoUser of config.demoUsers) {
        const roleId = roleMap.get(demoUser.role);
        if (!roleId) {
          throw new Error(`Role '${demoUser.role}' not found after seeding roles.`);
        }

        const userResult = await ensureUserRecord(
          connection,
          { ...demoUser, roleId },
          bcryptRounds,
        );

        if (userResult.created) {
          summary.demoUsersCreated.push({
            id: userResult.id,
            email: demoUser.email,
            role: demoUser.role,
          });
        } else if (
          userResult.username !== demoUser.username ||
          Number(userResult.roleId) !== Number(roleId)
        ) {
          logger?.warn?.(
            `Skipping demo membership for existing non-demo account '${demoUser.email}'.`,
          );
          continue;
        }

        if (
          await ensureMembershipRecord(connection, {
            userId: userResult.id,
            companyId: companyResult.id,
            roleId,
          })
        ) {
          summary.membershipsCreated += 1;
        }
      }
    }

    await connection.commit();
    logger.log?.(
      `Seed complete: roles=${summary.rolesSeeded}, adminId=${summary.adminId} (${summary.adminCreated ? "created" : "existing"}), demoUsersCreated=${summary.demoUsersCreated.length}, membershipsCreated=${summary.membershipsCreated}`,
    );
    return summary;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

const isCli =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isCli) {
  seedDatabase()
    .then(async () => {
      await defaultDb.end();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error("Database seeding failed:", error.message);
      await defaultDb.end().catch(() => {});
      process.exit(1);
    });
}
