import path from "node:path";
import { pathToFileURL } from "node:url";
import "../config/env.js";
import defaultDb from "../config/database.js";
import { ensureCoreRolesSeeded } from "../models/roleModel.js";

async function tableExists(connection, tableName) {
  const [rows] = await connection.execute(
    `SELECT 1
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
     LIMIT 1`,
    [tableName],
  );
  return rows.length > 0;
}

async function columnExists(connection, tableName, columnName) {
  const [rows] = await connection.execute(
    `SELECT 1
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND COLUMN_NAME = ?
     LIMIT 1`,
    [tableName, columnName],
  );
  return rows.length > 0;
}

async function indexExists(connection, tableName, indexName) {
  const [rows] = await connection.execute(
    `SELECT 1
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND INDEX_NAME = ?
     LIMIT 1`,
    [tableName, indexName],
  );
  return rows.length > 0;
}

async function constraintExists(connection, tableName, constraintName) {
  const [rows] = await connection.execute(
    `SELECT 1
     FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND CONSTRAINT_NAME = ?
     LIMIT 1`,
    [tableName, constraintName],
  );
  return rows.length > 0;
}

/**
 * Idempotently align an existing database with the unified auth and
 * multi-company workspace schema (`users` columns, `system_admins`,
 * `companies`, `company_memberships`, `invitations`, and core `roles`).
 */
export async function migrateAuthWorkspaceSchema({ db = defaultDb } = {}) {
  const connection = await db.getConnection();

  try {
    if (!(await columnExists(connection, "users", "employee_id"))) {
      await connection.execute(
        `ALTER TABLE users ADD COLUMN employee_id INT NULL AFTER role_id`,
      );
    }

    if (!(await columnExists(connection, "users", "username"))) {
      await connection.execute(
        `ALTER TABLE users ADD COLUMN username VARCHAR(50) NULL AFTER full_name`,
      );
    }

    if (!(await columnExists(connection, "users", "last_login"))) {
      await connection.execute(
        `ALTER TABLE users ADD COLUMN last_login DATETIME NULL AFTER is_active`,
      );
    }

    if (!(await indexExists(connection, "users", "uq_users_username"))) {
      await connection.execute(
        `ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)`,
      );
    }

    if (!(await indexExists(connection, "users", "uq_users_employee_id"))) {
      await connection.execute(
        `ALTER TABLE users ADD UNIQUE KEY uq_users_employee_id (employee_id)`,
      );
    }

    if (!(await constraintExists(connection, "users", "fk_users_employee_id"))) {
      await connection.execute(
        `ALTER TABLE users
         ADD CONSTRAINT fk_users_employee_id
           FOREIGN KEY (employee_id) REFERENCES employees (id)
           ON UPDATE CASCADE ON DELETE SET NULL`,
      );
    }

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS system_admins (
        user_id    INT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id),
        CONSTRAINT fk_system_admins_user_id
          FOREIGN KEY (user_id) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS companies (
        id         INT NOT NULL AUTO_INCREMENT,
        name       VARCHAR(150) NOT NULL,
        code       VARCHAR(50) NOT NULL,
        status     VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        created_by INT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_companies_code (code),
        KEY idx_companies_status (status),
        CONSTRAINT fk_companies_created_by
          FOREIGN KEY (created_by) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT chk_companies_status
          CHECK (status IN ('PENDING', 'APPROVED', 'SUSPENDED'))
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS company_memberships (
        id         INT NOT NULL AUTO_INCREMENT,
        user_id    INT NOT NULL,
        company_id INT NOT NULL,
        role_id    INT NOT NULL,
        project_id INT NULL,
        status     VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_company_membership (user_id, company_id),
        KEY idx_cm_company_id (company_id),
        KEY idx_cm_role_id (role_id),
        KEY idx_cm_project_id (project_id),
        CONSTRAINT fk_cm_user_id
          FOREIGN KEY (user_id) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_cm_company_id
          FOREIGN KEY (company_id) REFERENCES companies (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_cm_role_id
          FOREIGN KEY (role_id) REFERENCES roles (id)
          ON UPDATE CASCADE ON DELETE RESTRICT,
        CONSTRAINT fk_cm_project_id
          FOREIGN KEY (project_id) REFERENCES projects (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT chk_cm_status
          CHECK (status IN ('ACTIVE', 'INVITED', 'SUSPENDED'))
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS invitations (
        id          INT NOT NULL AUTO_INCREMENT,
        company_id  INT NOT NULL,
        email       VARCHAR(150) NOT NULL,
        role_id     INT NOT NULL,
        token_hash  CHAR(64) NOT NULL,
        status      VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        invited_by  INT NULL,
        expires_at  DATETIME NOT NULL,
        accepted_at DATETIME NULL,
        created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_invitations_token_hash (token_hash),
        KEY idx_invitations_company_email (company_id, email),
        CONSTRAINT fk_invitations_company_id
          FOREIGN KEY (company_id) REFERENCES companies (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_invitations_role_id
          FOREIGN KEY (role_id) REFERENCES roles (id)
          ON UPDATE CASCADE ON DELETE RESTRICT,
        CONSTRAINT fk_invitations_invited_by
          FOREIGN KEY (invited_by) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT chk_invitations_status
          CHECK (status IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'))
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await ensureCoreRolesSeeded(connection);
  } finally {
    connection.release();
  }
}

const TENANT_SCOPED_TABLES = [
  { table: "suppliers", index: "idx_suppliers_company_id", fk: "fk_suppliers_company_id" },
  {
    table: "materials",
    index: "idx_materials_company_id",
    fk: "fk_materials_company_id",
    oldUnique: "uq_materials_sku",
    newUnique: "uq_materials_company_sku",
    uniqueCols: "(company_id, sku)",
  },
  { table: "expenses", index: "idx_expenses_company_id", fk: "fk_expenses_company_id" },
  {
    table: "invoices",
    index: "idx_invoices_company_id",
    fk: "fk_invoices_company_id",
    oldUnique: "uq_invoices_invoice_number",
    newUnique: "uq_invoices_company_number",
    uniqueCols: "(company_id, invoice_number)",
  },
];

/**
 * Idempotently add `company_id` scoping (column, index, foreign key, and
 * tenant-scoped unique indexes) to `suppliers`, `materials`, `expenses`,
 * and `invoices`.
 */
export async function migrateCompanyScopingSchema({ db = defaultDb } = {}) {
  const connection = await db.getConnection();

  try {
    for (const cfg of TENANT_SCOPED_TABLES) {
      if (!(await tableExists(connection, cfg.table))) {
        continue;
      }

      if (!(await columnExists(connection, cfg.table, "company_id"))) {
        await connection.execute(
          `ALTER TABLE \`${cfg.table}\` ADD COLUMN \`company_id\` INT NULL AFTER \`id\``,
        );
      }

      if (!(await indexExists(connection, cfg.table, cfg.index))) {
        await connection.execute(
          `ALTER TABLE \`${cfg.table}\` ADD KEY \`${cfg.index}\` (\`company_id\`)`,
        );
      }

      // Backfill legacy rows with the earliest company record if one exists.
      await connection.execute(
        `UPDATE \`${cfg.table}\`
         SET \`company_id\` = (SELECT \`id\` FROM \`companies\` ORDER BY \`id\` ASC LIMIT 1)
         WHERE \`company_id\` IS NULL`,
      );

      const [nullRows] = await connection.execute(
        `SELECT COUNT(*) AS count FROM \`${cfg.table}\` WHERE \`company_id\` IS NULL`,
      );
      if (Number(nullRows?.[0]?.count ?? 0) === 0) {
        await connection.execute(
          `ALTER TABLE \`${cfg.table}\` MODIFY COLUMN \`company_id\` INT NOT NULL`,
        );
      }

      if (!(await constraintExists(connection, cfg.table, cfg.fk))) {
        await connection.execute(
          `ALTER TABLE \`${cfg.table}\`
           ADD CONSTRAINT \`${cfg.fk}\`
             FOREIGN KEY (\`company_id\`) REFERENCES \`companies\` (\`id\`)
             ON UPDATE CASCADE ON DELETE CASCADE`,
        );
      }

      if (cfg.oldUnique && (await indexExists(connection, cfg.table, cfg.oldUnique))) {
        await connection.execute(
          `ALTER TABLE \`${cfg.table}\` DROP INDEX \`${cfg.oldUnique}\``,
        );
      }

      if (cfg.newUnique && !(await indexExists(connection, cfg.table, cfg.newUnique))) {
        await connection.execute(
          `ALTER TABLE \`${cfg.table}\` ADD UNIQUE KEY \`${cfg.newUnique}\` ${cfg.uniqueCols}`,
        );
      }
    }
  } finally {
    connection.release();
  }
}

const isCli =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isCli) {
  Promise.resolve()
    .then(() => migrateAuthWorkspaceSchema())
    .then(() => migrateCompanyScopingSchema())
    .then(async () => {
      console.log("Auth, workspace & company scoping database migration completed successfully.");
      await defaultDb.end();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error("Migration failed:", error.message);
      await defaultDb.end().catch(() => {});
      process.exit(1);
    });
}
