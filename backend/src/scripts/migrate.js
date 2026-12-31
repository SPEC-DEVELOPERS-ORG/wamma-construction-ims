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
  {
    table: "projects",
    index: "idx_projects_company_id",
    fk: "fk_projects_company_id",
    oldUnique: "uq_projects_code",
    newUnique: "uq_projects_company_code",
    uniqueCols: "(company_id, project_code)",
  },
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
  { table: "stock_movements", index: "idx_stock_movements_company_id", fk: "fk_stock_movements_company_id" },
  { table: "purchase_orders", index: "idx_po_company_id", fk: "fk_po_company_id" },
];

/**
 * Idempotently ensure the inventory/procurement tables exist and add
 * `company_id` scoping (column, index, foreign key, and tenant-scoped unique
 * indexes) to `suppliers`, `materials`, `expenses`, `invoices`, and any legacy
 * rev-1 `stock_movements` / `purchase_orders` tables.
 */
export async function migrateCompanyScopingSchema({ db = defaultDb } = {}) {
  const connection = await db.getConnection();

  try {
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS material_requests (
        id             INT NOT NULL AUTO_INCREMENT,
        company_id     INT NOT NULL,
        project_id     INT NOT NULL,
        requested_by   INT NOT NULL,
        status         VARCHAR(20) NOT NULL DEFAULT 'pending',
        needed_by      DATE NULL,
        notes          TEXT NULL,
        reviewed_by    INT NULL,
        review_comment TEXT NULL,
        reviewed_at    DATETIME NULL,
        created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_material_requests_company_id (company_id),
        KEY idx_material_requests_project_id (project_id),
        KEY idx_material_requests_status (status),
        CONSTRAINT fk_material_requests_company_id
          FOREIGN KEY (company_id) REFERENCES companies (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_material_requests_project_id
          FOREIGN KEY (project_id) REFERENCES projects (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_material_requests_requested_by
          FOREIGN KEY (requested_by) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE RESTRICT,
        CONSTRAINT fk_material_requests_reviewed_by
          FOREIGN KEY (reviewed_by) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT chk_material_requests_status
          CHECK (status IN ('pending', 'approved', 'rejected'))
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS material_request_items (
        id                 INT NOT NULL AUTO_INCREMENT,
        request_id         INT NOT NULL,
        material_id        INT NOT NULL,
        quantity_requested DECIMAL(12, 2) NOT NULL,
        quantity_approved  DECIMAL(12, 2) NULL,
        notes              TEXT NULL,
        PRIMARY KEY (id),
        KEY idx_mri_request_id (request_id),
        KEY idx_mri_material_id (material_id),
        CONSTRAINT fk_mri_request_id
          FOREIGN KEY (request_id) REFERENCES material_requests (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_mri_material_id
          FOREIGN KEY (material_id) REFERENCES materials (id)
          ON UPDATE CASCADE ON DELETE RESTRICT,
        CONSTRAINT chk_mri_quantity_requested CHECK (quantity_requested > 0)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS stock_movements (
        id                 INT NOT NULL AUTO_INCREMENT,
        company_id         INT NOT NULL,
        material_id        INT NOT NULL,
        project_id         INT NULL,
        from_project_id    INT NULL,
        to_project_id      INT NULL,
        movement_type      VARCHAR(20) NOT NULL,
        quantity           DECIMAL(12, 2) NOT NULL,
        resulting_quantity DECIMAL(12, 2) NULL,
        reference          VARCHAR(120) NULL,
        notes         TEXT NULL,
        performed_by  INT NULL,
        occurred_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_stock_movements_company_id (company_id),
        KEY idx_stock_movements_material_id (material_id),
        KEY idx_stock_movements_project_id (project_id),
        KEY idx_stock_movements_from_project_id (from_project_id),
        KEY idx_stock_movements_to_project_id (to_project_id),
        CONSTRAINT fk_stock_movements_company_id
          FOREIGN KEY (company_id) REFERENCES companies (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_stock_movements_material_id
          FOREIGN KEY (material_id) REFERENCES materials (id)
          ON UPDATE CASCADE ON DELETE RESTRICT,
        CONSTRAINT fk_stock_movements_project_id
          FOREIGN KEY (project_id) REFERENCES projects (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT fk_stock_movements_from_project_id
          FOREIGN KEY (from_project_id) REFERENCES projects (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT fk_stock_movements_to_project_id
          FOREIGN KEY (to_project_id) REFERENCES projects (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT fk_stock_movements_performed_by
          FOREIGN KEY (performed_by) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT chk_stock_movements_type
          CHECK (movement_type IN ('in', 'out', 'transfer', 'adjustment')),
        CONSTRAINT chk_stock_movements_quantity CHECK (quantity > 0)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS purchase_orders (
        id           INT NOT NULL AUTO_INCREMENT,
        company_id   INT NOT NULL,
        request_id   INT NULL,
        supplier_id  INT NOT NULL,
        created_by   INT NULL,
        order_date   DATE NOT NULL DEFAULT (CURRENT_DATE),
        status       VARCHAR(20) NOT NULL DEFAULT 'created',
        total_amount DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
        notes        TEXT NULL,
        created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_po_company_id (company_id),
        KEY idx_po_request_id (request_id),
        KEY idx_po_supplier_id (supplier_id),
        CONSTRAINT fk_po_company_id
          FOREIGN KEY (company_id) REFERENCES companies (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_po_request_id
          FOREIGN KEY (request_id) REFERENCES material_requests (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT fk_po_supplier_id
          FOREIGN KEY (supplier_id) REFERENCES suppliers (id)
          ON UPDATE CASCADE ON DELETE RESTRICT,
        CONSTRAINT fk_po_created_by
          FOREIGN KEY (created_by) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT chk_po_status
          CHECK (status IN ('created', 'confirmed', 'delivered', 'cancelled'))
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS po_items (
        id                INT NOT NULL AUTO_INCREMENT,
        purchase_order_id INT NOT NULL,
        material_id       INT NOT NULL,
        quantity          DECIMAL(12, 2) NOT NULL,
        unit_price        DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
        PRIMARY KEY (id),
        KEY idx_po_items_po_id (purchase_order_id),
        KEY idx_po_items_material_id (material_id),
        CONSTRAINT fk_po_items_po_id
          FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_po_items_material_id
          FOREIGN KEY (material_id) REFERENCES materials (id)
          ON UPDATE CASCADE ON DELETE RESTRICT,
        CONSTRAINT chk_po_items_quantity CHECK (quantity > 0),
        CONSTRAINT chk_po_items_unit_price CHECK (unit_price >= 0)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS material_request_logs (
        id          INT NOT NULL AUTO_INCREMENT,
        company_id  INT NOT NULL,
        request_id  INT NOT NULL,
        action      VARCHAR(30) NOT NULL,
        from_status VARCHAR(20) NULL,
        to_status   VARCHAR(20) NOT NULL,
        actor_id    INT NULL,
        comment     TEXT NULL,
        created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_mrl_company_id (company_id),
        KEY idx_mrl_request_id (request_id),
        CONSTRAINT fk_mrl_company_id
          FOREIGN KEY (company_id) REFERENCES companies (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_mrl_request_id
          FOREIGN KEY (request_id) REFERENCES material_requests (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_mrl_actor_id
          FOREIGN KEY (actor_id) REFERENCES users (id)
          ON UPDATE CASCADE ON DELETE SET NULL,
        CONSTRAINT chk_mrl_action
          CHECK (action IN ('submitted', 'approved', 'rejected'))
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    if (
      (await tableExists(connection, "stock_movements")) &&
      !(await columnExists(connection, "stock_movements", "resulting_quantity"))
    ) {
      await connection.execute(
        `ALTER TABLE \`stock_movements\` ADD COLUMN \`resulting_quantity\` DECIMAL(12, 2) NULL AFTER \`quantity\``,
      );
    }

    if (
      (await tableExists(connection, "stock_movements")) &&
      !(await columnExists(connection, "stock_movements", "from_project_id"))
    ) {
      await connection.execute(
        `ALTER TABLE \`stock_movements\` ADD COLUMN \`from_project_id\` INT NULL AFTER \`project_id\``,
      );
    }

    if (
      (await tableExists(connection, "stock_movements")) &&
      !(await columnExists(connection, "stock_movements", "to_project_id"))
    ) {
      await connection.execute(
        `ALTER TABLE \`stock_movements\` ADD COLUMN \`to_project_id\` INT NULL AFTER \`from_project_id\``,
      );
    }

    if (
      (await tableExists(connection, "stock_movements")) &&
      !(await indexExists(connection, "stock_movements", "idx_stock_movements_from_project_id"))
    ) {
      await connection.execute(
        `ALTER TABLE \`stock_movements\` ADD KEY \`idx_stock_movements_from_project_id\` (\`from_project_id\`)`,
      );
    }

    if (
      (await tableExists(connection, "stock_movements")) &&
      !(await indexExists(connection, "stock_movements", "idx_stock_movements_to_project_id"))
    ) {
      await connection.execute(
        `ALTER TABLE \`stock_movements\` ADD KEY \`idx_stock_movements_to_project_id\` (\`to_project_id\`)`,
      );
    }

    if (
      (await tableExists(connection, "stock_movements")) &&
      !(await constraintExists(connection, "stock_movements", "fk_stock_movements_from_project_id"))
    ) {
      await connection.execute(
        `ALTER TABLE \`stock_movements\`
         ADD CONSTRAINT \`fk_stock_movements_from_project_id\`
           FOREIGN KEY (\`from_project_id\`) REFERENCES \`projects\` (\`id\`)
           ON UPDATE CASCADE ON DELETE SET NULL`,
      );
    }

    if (
      (await tableExists(connection, "stock_movements")) &&
      !(await constraintExists(connection, "stock_movements", "fk_stock_movements_to_project_id"))
    ) {
      await connection.execute(
        `ALTER TABLE \`stock_movements\`
         ADD CONSTRAINT \`fk_stock_movements_to_project_id\`
           FOREIGN KEY (\`to_project_id\`) REFERENCES \`projects\` (\`id\`)
           ON UPDATE CASCADE ON DELETE SET NULL`,
      );
    }

    if (await tableExists(connection, "stock_movements")) {
      const hasTypeCheck = await constraintExists(
        connection,
        "stock_movements",
        "chk_stock_movements_type",
      );
      if (hasTypeCheck) {
        const [checkRows] = await connection.execute(
          `SELECT CHECK_CLAUSE
           FROM INFORMATION_SCHEMA.CHECK_CONSTRAINTS
           WHERE CONSTRAINT_SCHEMA = DATABASE()
             AND CONSTRAINT_NAME = 'chk_stock_movements_type'
           LIMIT 1`,
        );
        const checkClause = checkRows?.[0]?.CHECK_CLAUSE;
        if (checkClause && !checkClause.includes("transfer")) {
          await connection.execute(
            `ALTER TABLE \`stock_movements\` DROP CHECK \`chk_stock_movements_type\``,
          );
          await connection.execute(
            `ALTER TABLE \`stock_movements\`
             ADD CONSTRAINT \`chk_stock_movements_type\`
               CHECK (\`movement_type\` IN ('in', 'out', 'transfer', 'adjustment'))`,
          );
        }
      } else {
        await connection.execute(
          `ALTER TABLE \`stock_movements\`
           ADD CONSTRAINT \`chk_stock_movements_type\`
             CHECK (\`movement_type\` IN ('in', 'out', 'transfer', 'adjustment'))`,
        );
      }
    }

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

      // Only backfill legacy NULL rows when at most one company exists.
      // Refusing when multiple companies exist prevents silently assigning
      // another tenant's legacy rows to company #1.
      const [preNullRows] = await connection.execute(
        `SELECT COUNT(*) AS count FROM \`${cfg.table}\` WHERE \`company_id\` IS NULL`,
      );
      const preNullCount = Number(preNullRows?.[0]?.count ?? 0);

      if (preNullCount > 0) {
        const [companyRows] = await connection.execute(
          `SELECT COUNT(*) AS count FROM \`companies\``,
        );
        const companyCount = Number(companyRows?.[0]?.count ?? 0);
        if (companyCount > 1) {
          throw new Error(
            `Cannot automatically backfill ${preNullCount} legacy row(s) in '${cfg.table}' with NULL company_id because ${companyCount} companies exist. Assign company_id manually before running migration.`,
          );
        }

        if (companyCount === 1) {
          await connection.execute(
            `UPDATE \`${cfg.table}\`
             SET \`company_id\` = (SELECT \`id\` FROM \`companies\` ORDER BY \`id\` ASC LIMIT 1)
             WHERE \`company_id\` IS NULL`,
          );
        }
      }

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
