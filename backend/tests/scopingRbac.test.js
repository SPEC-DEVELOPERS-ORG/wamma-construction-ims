import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import db from "../src/config/database.js";
import { ROLES, hasPermission } from "../src/constants/roles.js";
import { generateAccessToken } from "../src/services/authService.js";
import { migrateCompanyScopingSchema } from "../src/scripts/migrate.js";
import {
  findAllSuppliers,
  findSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} from "../src/models/supplierModel.js";
import {
  findAllMaterials,
  findMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial,
} from "../src/models/materialModel.js";
import {
  findAllExpenses,
  findExpenseById,
  findAllInvoices,
  findInvoiceById,
} from "../src/models/financeModel.js";
import {
  getDashboardSummary,
  getFinanceDashboard,
  getOperationsDashboard,
} from "../src/services/dashboardService.js";
import {
  getSummaryHandler,
  getFinanceDashboardHandler,
} from "../src/controllers/dashboardController.js";
import {
  listMaterialRequests,
  getMaterialRequest,
  submitMaterialRequest,
  approveMaterialRequest,
} from "../src/services/materialRequestService.js";
import { findMaterialRequestById } from "../src/models/materialRequestModel.js";
import { findProjectByIdForCompany } from "../src/models/projectModel.js";
import { createExpense, createInvoice } from "../src/services/financeService.js";
import { recordStockMovement, transferMaterialStock } from "../src/services/materialService.js";
import { httpError } from "../src/utils/httpError.js";
import AppError from "../src/utils/AppError.js";
import { parsePagination } from "../src/utils/pagination.js";
import app from "../src/app.js";

process.env.JWT_SECRET = "test_secret_key_for_unit_tests_only";
process.env.JWT_EXPIRES_IN = "15m";

function captureDbQueries(fn) {
  const queries = [];
  const originalQuery = db.query.bind(db);
  db.query = async (sql, params = []) => {
    queries.push({ sql, params });
    if (sql.includes("COUNT(*)")) {
      return [[{ total: 0, active: 0, pending: 0, low_stock: 0, total_amount: 0 }]];
    }
    if (sql.includes("GROUP BY")) {
      return [[]];
    }
    if (sql.startsWith("INSERT")) {
      return [{ insertId: 42, affectedRows: 1 }];
    }
    if (sql.startsWith("UPDATE") || sql.startsWith("DELETE")) {
      return [{ affectedRows: 1 }];
    }
    return [[]];
  };

  return Promise.resolve()
    .then(() => fn(queries))
    .finally(() => {
      db.query = originalQuery;
    });
}

test("RBAC matrix defines inventory:manage and finance:manage for appropriate roles", () => {
  assert.equal(hasPermission(ROLES.ADMINISTRATOR, "inventory:manage"), true);
  assert.equal(hasPermission(ROLES.ADMINISTRATOR, "finance:manage"), true);

  assert.equal(hasPermission(ROLES.PROJECT_MANAGER, "inventory:manage"), true);
  assert.equal(hasPermission(ROLES.PROJECT_MANAGER, "finance:manage"), true);

  assert.equal(hasPermission(ROLES.ENGINEER, "inventory:manage"), false);
  assert.equal(hasPermission(ROLES.ENGINEER, "finance:manage"), false);

  assert.equal(hasPermission(ROLES.WORKER, "inventory:manage"), false);
  assert.equal(hasPermission(ROLES.WORKER, "finance:manage"), false);
});

test("schema.sql adds company_id, indexes, and foreign keys to tenant tables", () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const schemaSql = fs.readFileSync(
    path.resolve(dir, "../database/schema.sql"),
    "utf8",
  );

  for (const snippet of [
    "idx_suppliers_company_id",
    "fk_suppliers_company_id",
    "uq_materials_company_sku",
    "idx_materials_company_id",
    "fk_materials_company_id",
    "idx_expenses_company_id",
    "fk_expenses_company_id",
    "uq_invoices_company_number",
    "idx_invoices_company_id",
    "fk_invoices_company_id",
    "CREATE TABLE IF NOT EXISTS `material_requests`",
    "CREATE TABLE IF NOT EXISTS `material_request_items`",
    "CREATE TABLE IF NOT EXISTS `stock_movements`",
    "CREATE TABLE IF NOT EXISTS `purchase_orders`",
    "CREATE TABLE IF NOT EXISTS `po_items`",
  ]) {
    assert.equal(schemaSql.includes(snippet), true, `Missing ${snippet}`);
  }
});

test("migrateCompanyScopingSchema runs idempotent company_id migrations for all tenant tables", async () => {
  const executedSql = [];
  const mockConnection = {
    release: () => {},
    execute: async (sql) => {
      executedSql.push(sql);
      if (sql.includes("INFORMATION_SCHEMA.TABLES")) {
        return [[{ 1: 1 }]];
      }
      if (sql.includes("INFORMATION_SCHEMA.COLUMNS")) {
        return [[]];
      }
      if (sql.includes("INFORMATION_SCHEMA.STATISTICS")) {
        return sql.includes("uq_materials_sku") || sql.includes("uq_invoices_invoice_number")
          ? [[{ 1: 1 }]]
          : [[]];
      }
      if (sql.includes("INFORMATION_SCHEMA.TABLE_CONSTRAINTS")) {
        return [[]];
      }
      if (sql.includes("SELECT COUNT(*) AS count")) {
        return [[{ count: 0 }]];
      }
      return [{ affectedRows: 0 }];
    },
  };

  await migrateCompanyScopingSchema({
    db: { getConnection: async () => mockConnection },
  });

  for (const table of [
    "material_requests",
    "material_request_items",
    "stock_movements",
    "purchase_orders",
    "po_items",
  ]) {
    assert.equal(
      executedSql.some((s) => s.includes(`CREATE TABLE IF NOT EXISTS ${table}`)),
      true,
      `Expected CREATE TABLE IF NOT EXISTS ${table}`,
    );
  }

  for (const table of [
    "suppliers",
    "materials",
    "expenses",
    "invoices",
    "stock_movements",
    "purchase_orders",
  ]) {
    assert.equal(
      executedSql.some((s) => s.includes(`ALTER TABLE \`${table}\` ADD COLUMN \`company_id\``)),
      true,
      `Expected ADD COLUMN company_id on ${table}`,
    );
  }
  for (const fk of [
    "fk_suppliers_company_id",
    "fk_materials_company_id",
    "fk_expenses_company_id",
    "fk_invoices_company_id",
    "fk_stock_movements_company_id",
    "fk_po_company_id",
  ]) {
    assert.equal(
      executedSql.some((s) => s.includes(fk)),
      true,
      `Expected foreign key ${fk}`,
    );
  }
  assert.equal(
    executedSql.some((s) => s.includes("uq_materials_company_sku")),
    true,
  );
  assert.equal(
    executedSql.some((s) => s.includes("uq_invoices_company_number")),
    true,
  );
});

test("supplier, material, and finance models scope every query by companyId", async () => {
  const companyId = 7;

  await captureDbQueries(async (queries) => {
    await findAllSuppliers({ companyId, search: "cement" });
    assert.match(queries[0].sql, /WHERE company_id = \? AND \(name LIKE \? OR contact_person LIKE \? OR email LIKE \?\)/);
    assert.equal(queries[0].params[0], companyId);

    await findSupplierById(12, companyId);
    assert.match(queries[1].sql, /WHERE id = \? AND company_id = \?/);
    assert.deepEqual(queries[1].params, [12, companyId]);

    await createSupplier({ companyId, name: "Abay Cement" });
    assert.match(queries[2].sql, /INSERT INTO suppliers \(company_id,/);
    assert.equal(queries[2].params[0], companyId);

    await updateSupplier(12, companyId, { name: "Updated Cement" });
    assert.match(queries[4].sql, /WHERE id = \? AND company_id = \?/);
    assert.deepEqual(queries[4].params.slice(-2), [12, companyId]);

    await deleteSupplier(12, companyId);
    assert.match(queries[6].sql, /DELETE FROM suppliers WHERE id = \? AND company_id = \?/);
    assert.deepEqual(queries[6].params, [12, companyId]);
  });

  await captureDbQueries(async (queries) => {
    await findAllMaterials({ companyId, search: "rebar" });
    assert.match(queries[0].sql, /WHERE m\.company_id = \? AND \(m\.name LIKE \? OR m\.sku LIKE \? OR m\.category LIKE \?\)/);
    assert.match(queries[0].sql, /s\.company_id = m\.company_id/);
    assert.equal(queries[0].params[0], companyId);

    await findMaterialById(9, companyId);
    assert.match(queries[1].sql, /WHERE m\.id = \? AND m\.company_id = \?/);
    assert.deepEqual(queries[1].params, [9, companyId]);

    await createMaterial({
      company_id: companyId,
      sku: "CEM-001",
      name: "Cement",
      category: "Structural",
      unit: "bag",
    });
    assert.match(queries[2].sql, /INSERT INTO materials \(company_id,/);
    assert.equal(queries[2].params[0], companyId);

    await updateMaterial(9, companyId, { name: "Steel" });
    assert.match(queries[4].sql, /WHERE id = \? AND company_id = \?/);
    assert.deepEqual(queries[4].params.slice(-2), [9, companyId]);

    await deleteMaterial(9, companyId);
    assert.match(queries[6].sql, /DELETE FROM materials WHERE id = \? AND company_id = \?/);
    assert.deepEqual(queries[6].params, [9, companyId]);
  });

  await captureDbQueries(async (queries) => {
    await findAllExpenses({ companyId, status: "approved" });
    assert.match(queries[0].sql, /WHERE e\.company_id = \? AND e\.status = \?/);
    assert.match(queries[0].sql, /ORDER BY e\.expense_date DESC, e\.created_at DESC, e\.id DESC/);
    assert.equal(queries[0].params[0], companyId);

    await findExpenseById(3, companyId);
    assert.match(queries[1].sql, /WHERE e\.id = \? AND e\.company_id = \?/);
    assert.deepEqual(queries[1].params, [3, companyId]);

    await findAllInvoices({ companyId, status: "paid" });
    assert.match(queries[2].sql, /WHERE i\.company_id = \? AND i\.status = \?/);
    assert.match(queries[2].sql, /ORDER BY i\.issue_date DESC, i\.created_at DESC, i\.id DESC/);
    assert.equal(queries[2].params[0], companyId);

    await findInvoiceById(4, companyId);
    assert.match(queries[3].sql, /WHERE i\.id = \? AND i\.company_id = \?/);
    assert.deepEqual(queries[3].params, [4, companyId]);
  });
});

test("material requests restrict workers to their own requested_by rows", async () => {
  await captureDbQueries(async (queries) => {
    await listMaterialRequests({
      companyId: 5,
      actor: { id: 12, role: ROLES.WORKER },
    });
    assert.match(queries[0].sql, /mr\.company_id = \? AND mr\.requested_by = \?/);
    assert.deepEqual(queries[0].params.slice(0, 2), [5, 12]);

    await assert.rejects(
      () => getMaterialRequest(99, 5, { id: 12, role: ROLES.WORKER }),
      (err) => err.status === 404,
    );
    assert.match(queries[1].sql, /mr\.id = \? AND mr\.company_id = \? AND mr\.requested_by = \?/);
    assert.deepEqual(queries[1].params, [99, 5, 12]);

    await listMaterialRequests({
      companyId: 5,
      actor: { id: 2, role: ROLES.PROJECT_MANAGER },
    });
    assert.equal(/mr\.requested_by = \?/.test(queries[2].sql), false);
  });
});

test("parsePagination rejects unsafe page/limit values and overflowing offsets", () => {
  assert.deepEqual(parsePagination({}), { limit: 50, offset: 0, page: 1 });
  assert.deepEqual(parsePagination({ page: "2", limit: "25" }), { limit: 25, offset: 25, page: 2 });
  assert.deepEqual(parsePagination({ page: "1", limit: "500" }), { limit: 100, offset: 0, page: 1 });

  for (const badQuery of [
    { page: "1" + "0".repeat(307) },
    { page: String(Number.MAX_SAFE_INTEGER), limit: "50" },
    { page: "0" },
    { page: "-2" },
    { page: "1.5" },
    { page: "abc" },
    { limit: "0" },
    { limit: "abc" },
  ]) {
    assert.throws(() => parsePagination(badQuery), (err) => err.status === 400);
  }
});

test("dashboard queries and summary handler gate finance totals and scope by companyId", async () => {
  const companyId = 15;

  await captureDbQueries(async (queries) => {
    const summary = await getDashboardSummary(companyId, { includeFinance: true });
    assert.equal(queries.length, 7);
    assert.ok("expenses" in summary);
    assert.ok("invoices" in summary);
    for (const q of queries) {
      assert.match(q.sql, /company_id = \?/);
      assert.ok(q.params.length > 0 && q.params.every((p) => p === companyId));
    }
  });

  await captureDbQueries(async (queries) => {
    let payload = null;
    await getSummaryHandler(
      { user: { companyId, role: ROLES.ENGINEER } },
      { json: (body) => { payload = body; } },
    );
    assert.equal(payload.success, true);
    assert.equal(queries.length, 5);
    assert.equal("expenses" in payload.data, false);
    assert.equal("invoices" in payload.data, false);
  });

  await captureDbQueries(async (queries) => {
    let payload = null;
    await getSummaryHandler(
      { user: { companyId, role: ROLES.PROJECT_MANAGER } },
      { json: (body) => { payload = body; } },
    );
    assert.equal(payload.success, true);
    assert.equal(queries.length, 7);
    assert.ok("expenses" in payload.data);
    assert.ok("invoices" in payload.data);
  });

  await captureDbQueries(async (queries) => {
    await getFinanceDashboard(companyId);
    assert.equal(queries.length, 3);
    for (const q of queries) {
      assert.match(q.sql, /company_id = \?/);
      assert.deepEqual(q.params, [companyId]);
    }
  });

  await captureDbQueries(async (queries) => {
    let payload = null;
    await getFinanceDashboardHandler(
      { user: { companyId } },
      { json: (body) => { payload = body; } },
    );
    assert.equal(payload.success, true);
    assert.equal(queries.length, 3);
    for (const q of queries) {
      assert.deepEqual(q.params, [companyId]);
    }
  });
});

test("material request approve/reject routes use real role names and block engineer/worker", async () => {
  const originalQuery = db.query;
  const originalExecute = db.execute;
  const stubCompany = async (sql) =>
    String(sql).includes("FROM companies")
      ? [[{ id: 1, status: "APPROVED" }], []]
      : [[], []];
  db.query = stubCompany;
  db.execute = stubCompany;

  const server = app.listen(0);
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  try {
    const engineerToken = generateAccessToken({
      userId: 3,
      role: ROLES.ENGINEER,
      roleId: 3,
      companyId: 1,
    });
    const workerToken = generateAccessToken({
      userId: 4,
      role: ROLES.WORKER,
      roleId: 4,
      companyId: 1,
    });

    for (const token of [engineerToken, workerToken]) {
      for (const action of ["approve", "reject"]) {
        const res = await fetch(`${baseUrl}/material-requests/1/${action}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        });
        assert.equal(res.status, 403);
      }

      const createSupplierRes = await fetch(`${baseUrl}/suppliers`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "Test Supplier" }),
      });
      assert.equal(createSupplierRes.status, 403);

      const createExpenseRes = await fetch(`${baseUrl}/finance/expenses`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      assert.equal(createExpenseRes.status, 403);
    }

    // Administrator and project_manager must pass role/permission middleware
    // (validation fails with 400 on missing fields instead of 403 Forbidden).
    const pmToken = generateAccessToken({
      userId: 2,
      role: ROLES.PROJECT_MANAGER,
      roleId: 2,
      companyId: 1,
    });
    const adminToken = generateAccessToken({
      userId: 1,
      role: ROLES.ADMINISTRATOR,
      roleId: 1,
      companyId: 1,
    });

    for (const token of [pmToken, adminToken]) {
      const supplierRes = await fetch(`${baseUrl}/suppliers`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      assert.equal(supplierRes.status, 400);

      const expenseRes = await fetch(`${baseUrl}/finance/expenses`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      assert.equal(expenseRes.status, 400);
    }

    // Verify route file no longer uses invalid role names.
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const routeSource = fs.readFileSync(
      path.resolve(dir, "../src/routes/materialRequestRoutes.js"),
      "utf8",
    );
    assert.equal(routeSource.includes('"admin"'), false);
    assert.equal(routeSource.includes('"general_manager"'), false);
    assert.equal(routeSource.includes('"department_manager"'), false);
    assert.equal(routeSource.includes('requirePermission("requests:approve")'), true);
    assert.equal(routeSource.includes('requireAnyPermission("requests:submit", "inventory:submit")'), true);
  } finally {
    db.query = originalQuery;
    db.execute = originalExecute;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("cross-company project_id is rejected in finance, material requests, and stock movements", async () => {
  const queries = [];
  const originalQuery = db.query.bind(db);
  const originalGetConnection = db.getConnection.bind(db);

  db.query = async (sql, params = []) => {
    queries.push({ sql, params });
    return [[]];
  };

  db.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      queries.push({ sql, params });
      if (sql.includes("FROM companies WHERE id = ?")) {
        return [[{ id: 10 }]];
      }
      if (sql.includes("FROM projects p")) {
        return [[]]; // Project not linked to company 10
      }
      return [[]];
    },
  });

  try {
    await assert.rejects(() => findProjectByIdForCompany(99, null), /companyId is required/);

    await findProjectByIdForCompany(99, 10);
    assert.match(queries[0].sql, /p\.company_id = \?/);
    assert.match(queries[0].sql, /company_memberships cm/);
    assert.deepEqual(queries[0].params, [99, 10, 10]);

    await assert.rejects(
      () =>
        createExpense(
          { project_id: 99, category: "Fuel", description: "Diesel", amount: 100 },
          10,
        ),
      (err) => err.status === 404,
    );

    await assert.rejects(
      () =>
        createInvoice(
          { invoice_number: "INV-1", project_id: 99, amount: 500, due_date: "2026-12-31" },
          10,
        ),
      (err) => err.status === 404,
    );

    await assert.rejects(
      () =>
        submitMaterialRequest(
          { project_id: 99, items: [{ material_id: 1, quantity_requested: 5 }] },
          { companyId: 10, userId: 3 },
        ),
      (err) => err.status === 404,
    );

    await assert.rejects(
      () =>
        recordStockMovement(
          1,
          { movement_type: "in", quantity: 5, project_id: 99 },
          { companyId: 10, userId: 3 },
        ),
      (err) => err.status === 404,
    );
  } finally {
    db.query = originalQuery;
    db.getConnection = originalGetConnection;
  }
});

test("migrateCompanyScopingSchema refuses to backfill NULL company_id when multiple companies exist", async () => {
  const mockConnection = {
    release: () => {},
    execute: async (sql) => {
      if (sql.includes("INFORMATION_SCHEMA.TABLES")) return [[{ 1: 1 }]];
      if (sql.includes("INFORMATION_SCHEMA.COLUMNS")) return [[{ 1: 1 }]];
      if (sql.includes("INFORMATION_SCHEMA.STATISTICS")) return [[{ 1: 1 }]];
      if (sql.includes("INFORMATION_SCHEMA.TABLE_CONSTRAINTS")) return [[{ 1: 1 }]];
      if (sql.includes("WHERE `company_id` IS NULL")) return [[{ count: 3 }]];
      if (sql.includes("FROM `companies`")) return [[{ count: 2 }]];
      return [{ affectedRows: 0 }];
    },
  };

  await assert.rejects(
    () => migrateCompanyScopingSchema({ db: { getConnection: async () => mockConnection } }),
    /2 companies exist/,
  );
});

test("approveMaterialRequest validates 0 <= quantity_approved <= quantity_requested and findMaterialRequestById requires companyId", async () => {
  await assert.rejects(() => findMaterialRequestById(1, null), /companyId is required/);

  const originalGetConnection = db.getConnection.bind(db);
  db.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql) => {
      if (sql.includes("FROM material_requests")) {
        return [[{ id: 1, company_id: 5, requested_by: 99, status: "pending" }]];
      }
      if (sql.includes("FROM material_request_items")) {
        return [[{ id: 10, quantity_requested: "20.00" }]];
      }
      return [{ affectedRows: 1 }];
    },
  });

  try {
    await assert.rejects(
      () =>
        approveMaterialRequest(
          1,
          { items: [{ id: 10, quantity_approved: -1 }] },
          { companyId: 5, userId: 2 },
        ),
      (err) => err.status === 400,
    );

    await assert.rejects(
      () =>
        approveMaterialRequest(
          1,
          { items: [{ id: 10, quantity_approved: 25 }] },
          { companyId: 5, userId: 2 },
        ),
      (err) => err.status === 400,
    );

    await assert.rejects(
      () =>
        approveMaterialRequest(
          1,
          { items: [{ id: 999, quantity_approved: 5 }] },
          { companyId: 5, userId: 2 },
        ),
      (err) => err.status === 400,
    );
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test("recordStockMovement stores resulting_quantity and httpError returns AppError", async () => {
  const err = httpError(404, "Missing");
  assert.equal(err instanceof AppError, true);
  assert.equal(err.status, 404);
  assert.equal(err.statusCode, 404);

  const insertedParams = [];
  const originalGetConnection = db.getConnection.bind(db);
  db.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      if (sql.includes("SELECT id, quantity_in_stock FROM materials")) {
        return [[{ id: 1, quantity_in_stock: "15.00" }]];
      }
      if (sql.includes("INSERT INTO stock_movements")) {
        insertedParams.push(params);
        return [{ insertId: 77 }];
      }
      if (sql.includes("FROM materials m")) {
        return [[{ id: 1, quantity_in_stock: "40.00" }]];
      }
      return [{ affectedRows: 1 }];
    },
  });

  try {
    const res = await recordStockMovement(
      1,
      { movement_type: "adjustment", quantity: 40 },
      { companyId: 5, userId: 2 },
    );
    assert.equal(res.movement_id, 77);
    assert.equal(insertedParams[0][4], 40); // quantity
    assert.equal(insertedParams[0][5], 40); // resulting_quantity
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test("core operational roles (department_manager, procurement_officer, storekeeper, finance_officer) have expected RBAC permissions", () => {
  assert.equal(hasPermission(ROLES.DEPARTMENT_MANAGER, "requests:approve"), true);
  assert.equal(hasPermission(ROLES.DEPARTMENT_MANAGER, "requests:submit"), true);
  assert.equal(hasPermission(ROLES.DEPARTMENT_MANAGER, "finance:manage"), false);

  assert.equal(hasPermission(ROLES.PROCUREMENT_OFFICER, "inventory:manage"), true);
  assert.equal(hasPermission(ROLES.PROCUREMENT_OFFICER, "requests:approve"), false);

  assert.equal(hasPermission(ROLES.STOREKEEPER, "inventory:manage"), true);
  assert.equal(hasPermission(ROLES.STOREKEEPER, "finance:manage"), false);

  assert.equal(hasPermission(ROLES.FINANCE_OFFICER, "finance:manage"), true);
  assert.equal(hasPermission(ROLES.FINANCE_OFFICER, "finance:read"), true);
  assert.equal(hasPermission(ROLES.FINANCE_OFFICER, "inventory:manage"), false);
});

test("schema.sql includes material_request_logs and stock transfer columns", () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const schemaSql = fs.readFileSync(
    path.resolve(dir, "../database/schema.sql"),
    "utf8",
  );

  for (const snippet of [
    "CREATE TABLE IF NOT EXISTS `material_request_logs`",
    "from_project_id",
    "to_project_id",
    "CHECK (`movement_type` IN ('in', 'out', 'transfer', 'adjustment'))",
    "'department_manager'",
    "'procurement_officer'",
    "'storekeeper'",
    "'finance_officer'",
  ]) {
    assert.equal(schemaSql.includes(snippet), true, `Missing ${snippet}`);
  }
});

test("transferMaterialStock validates project targets and transfers stock transactionally", async () => {
  await assert.rejects(
    () => transferMaterialStock(1, { quantity: 5 }, { companyId: 10, userId: 2 }),
    (err) => err.status === 400,
  );

  await assert.rejects(
    () =>
      transferMaterialStock(
        1,
        { quantity: 5, from_project_id: 3, to_project_id: 3 },
        { companyId: 10, userId: 2 },
      ),
    (err) => err.status === 400,
  );

  const queries = [];
  const originalGetConnection = db.getConnection.bind(db);
  db.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      queries.push({ sql, params });
      if (sql.includes("FROM projects")) {
        return [[{ id: 7, company_id: 10 }]];
      }
      if (sql.includes("SELECT id, quantity_in_stock FROM materials")) {
        return [[{ id: 1, quantity_in_stock: "50.00" }]];
      }
      if (sql.includes("INSERT INTO stock_movements")) {
        return [{ insertId: 88 }];
      }
      if (sql.includes("FROM materials m")) {
        return [[{ id: 1, quantity_in_stock: "35.00" }]];
      }
      return [{ affectedRows: 1 }];
    },
  });

  try {
    const res = await transferMaterialStock(
      1,
      { quantity: 15, to_project_id: 7, reference: "TR-100" },
      { companyId: 10, userId: 2 },
    );
    assert.equal(res.movement_id, 88);
    assert.equal(queries.some((q) => q.sql.includes("INSERT INTO project_materials")), true);
    const movementInsert = queries.find((q) => q.sql.includes("INSERT INTO stock_movements"));
    assert.equal(movementInsert.params[3], "transfer");
    assert.equal(movementInsert.params[5], 35); // resulting_quantity: 50 - 15
    assert.equal(movementInsert.params[10], 7); // to_project_id
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test("transferMaterialStock rejects and consumes source project holdings on return/site-to-site transfers", async () => {
  const queries = [];
  let sourceHoldings = [{ id: 101, quantity_allocated: "10.00" }];
  const originalGetConnection = db.getConnection.bind(db);
  db.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      queries.push({ sql, params });
      if (sql.includes("FROM projects")) {
        return [[{ id: params[0], company_id: 10 }]];
      }
      if (sql.includes("SELECT id, quantity_in_stock FROM materials")) {
        return [[{ id: 1, quantity_in_stock: "35.00" }]];
      }
      if (sql.includes("FROM project_materials")) {
        return [sourceHoldings];
      }
      if (sql.includes("INSERT INTO stock_movements")) {
        return [{ insertId: 91 }];
      }
      if (sql.includes("FROM materials m")) {
        return [[{ id: 1, quantity_in_stock: "45.00" }]];
      }
      return [{ affectedRows: 1 }];
    },
  });

  try {
    await assert.rejects(
      () =>
        transferMaterialStock(
          1,
          { quantity: 15, from_project_id: 7 },
          { companyId: 10, userId: 2 },
        ),
      (err) => err.status === 400 && /Insufficient stock at source project/.test(err.message),
    );

    sourceHoldings = [{ id: 101, quantity_allocated: "10.00" }];
    const res = await transferMaterialStock(
      1,
      { quantity: 10, from_project_id: 7 },
      { companyId: 10, userId: 2 },
    );
    assert.equal(res.movement_id, 91);
    assert.equal(
      queries.some((q) => q.sql.includes("DELETE FROM project_materials WHERE id = ?")),
      true,
    );
    const movementInsert = queries.find((q) => q.sql.includes("INSERT INTO stock_movements"));
    assert.equal(movementInsert.params[5], 45); // 35 + 10 returned to warehouse
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test("migrateCompanyScopingSchema upgrades old chk_stock_movements_type constraint", async () => {
  const executedSql = [];
  const mockConnection = {
    release: () => {},
    execute: async (sql) => {
      executedSql.push(sql);
      if (sql.includes("INFORMATION_SCHEMA.TABLES")) return [[{ 1: 1 }]];
      if (sql.includes("INFORMATION_SCHEMA.COLUMNS")) return [[{ 1: 1 }]];
      if (sql.includes("INFORMATION_SCHEMA.STATISTICS")) return [[{ 1: 1 }]];
      if (sql.includes("INFORMATION_SCHEMA.TABLE_CONSTRAINTS")) return [[{ 1: 1 }]];
      if (sql.includes("INFORMATION_SCHEMA.CHECK_CONSTRAINTS")) {
        return [[{ CHECK_CLAUSE: "(`movement_type` in ('in','out','adjustment'))" }]];
      }
      if (sql.includes("SELECT COUNT(*) AS count")) return [[{ count: 0 }]];
      return [{ affectedRows: 0 }];
    },
  };

  await migrateCompanyScopingSchema({ db: { getConnection: async () => mockConnection } });
  assert.equal(
    executedSql.some((s) => s.includes("DROP CHECK `chk_stock_movements_type`")),
    true,
  );
  assert.equal(
    executedSql.some(
      (s) => s.includes("ADD CONSTRAINT `chk_stock_movements_type`") && s.includes("'transfer'"),
    ),
    true,
  );
});

test("material requests write material_request_logs on submit and approve", async () => {
  const queries = [];
  const originalGetConnection = db.getConnection.bind(db);
  db.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      queries.push({ sql, params });
      if (sql.includes("FROM companies")) return [[{ id: 10 }]];
      if (sql.includes("FROM projects")) return [[{ id: 4, company_id: 10 }]];
      if (sql.includes("SELECT id FROM materials")) return [[{ id: 2 }]];
      if (sql.includes("INSERT INTO material_requests")) return [{ insertId: 55 }];
      if (sql.includes("SELECT id, company_id, requested_by, status")) {
        return [[{ id: 55, company_id: 10, requested_by: 99, status: "pending" }]];
      }
      if (sql.includes("FROM material_requests mr")) {
        return [[{ id: 55, company_id: 10, status: "pending" }]];
      }
      if (sql.includes("FROM material_request_items")) return [[]];
      return [{ affectedRows: 1 }];
    },
  });

  try {
    await submitMaterialRequest(
      { project_id: 4, notes: "Urgent cement", items: [{ material_id: 2, quantity_requested: 10 }] },
      { companyId: 10, userId: 3 },
    );
    const submitLog = queries.find(
      (q) => q.sql.includes("INSERT INTO material_request_logs") && q.sql.includes("'submitted'"),
    );
    assert.ok(submitLog, "Expected submitted audit log insert");

    await approveMaterialRequest(
      55,
      { review_comment: "Approved by DM" },
      { companyId: 10, userId: 8 },
    );
    const decisionLog = queries.find(
      (q) => q.sql.includes("INSERT INTO material_request_logs") && !q.sql.includes("'submitted'"),
    );
    assert.ok(decisionLog, "Expected decision audit log insert");
    assert.equal(decisionLog.params[2], "approved");
  } finally {
    db.getConnection = originalGetConnection;
  }
});

test("getOperationsDashboard scopes low-stock, pending requests, and movements by companyId", async () => {
  await captureDbQueries(async (queries) => {
    const data = await getOperationsDashboard(77);
    assert.ok(Array.isArray(data.low_stock_materials));
    assert.ok(Array.isArray(data.pending_material_requests));
    assert.ok(Array.isArray(data.recent_stock_movements));
    assert.equal(queries.length, 3);
    for (const q of queries) {
      assert.equal(q.params[0], 77);
    }
  });
});
