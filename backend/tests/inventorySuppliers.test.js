import test from "node:test";
import assert from "node:assert/strict";

import app from "../src/app.js";
import db from "../src/config/database.js";
import { ROLES } from "../src/constants/roles.js";
import { generateAccessToken } from "../src/services/authService.js";
import {
  addMaterial,
  editMaterial,
  removeMaterial,
  recordStockMovement,
} from "../src/services/materialService.js";
import {
  addSupplier,
  editSupplier,
  removeSupplier,
} from "../src/services/supplierService.js";

process.env.JWT_SECRET = "test_secret_key_for_unit_tests_only";
process.env.JWT_EXPIRES_IN = "15m";

function tokenFor(role, userId = 1, companyId = 10) {
  return generateAccessToken({ userId, role, roleId: 1, companyId });
}

async function withServer(fn) {
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function apiJson(baseUrl, path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

test("material and supplier HTTP routes enforce auth, RBAC, ID validation, and query validation", async () => {
  const storekeeperToken = tokenFor(ROLES.STOREKEEPER, 5, 10);
  const procurementToken = tokenFor(ROLES.PROCUREMENT_OFFICER, 6, 10);
  const workerToken = tokenFor(ROLES.WORKER, 7, 10);
  const engineerToken = tokenFor(ROLES.ENGINEER, 8, 10);

  await withServer(async (baseUrl) => {
    // Unauthenticated
    for (const ep of ["/materials", "/suppliers"]) {
      const r = await apiJson(baseUrl, ep);
      assert.equal(r.status, 401, `Expected 401 for GET ${ep}`);
    }

    // Read-only roles blocked on writes
    for (const token of [workerToken, engineerToken]) {
      assert.equal(
        (await apiJson(baseUrl, "/materials", { method: "POST", token, body: { sku: "A", name: "B", category: "C", unit: "kg" } })).status,
        403,
      );
      assert.equal(
        (await apiJson(baseUrl, "/materials/1", { method: "PUT", token, body: { name: "Updated" } })).status,
        403,
      );
      assert.equal(
        (await apiJson(baseUrl, "/materials/1", { method: "DELETE", token })).status,
        403,
      );
      assert.equal(
        (await apiJson(baseUrl, "/suppliers", { method: "POST", token, body: { name: "Sup" } })).status,
        403,
      );
      assert.equal(
        (await apiJson(baseUrl, "/suppliers/1", { method: "DELETE", token })).status,
        403,
      );
    }

    // Invalid :id params rejected with 400
    for (const badId of ["abc", "0", "-5", "1.5"]) {
      assert.equal(
        (await apiJson(baseUrl, `/materials/${badId}`, { token: storekeeperToken })).status,
        400,
      );
      assert.equal(
        (await apiJson(baseUrl, `/materials/${badId}`, { method: "PUT", token: storekeeperToken, body: { name: "X" } })).status,
        400,
      );
      assert.equal(
        (await apiJson(baseUrl, `/materials/${badId}`, { method: "DELETE", token: storekeeperToken })).status,
        400,
      );
      assert.equal(
        (await apiJson(baseUrl, `/materials/${badId}/movements`, { token: storekeeperToken })).status,
        400,
      );
      assert.equal(
        (await apiJson(baseUrl, `/materials/${badId}/stock`, { method: "POST", token: storekeeperToken, body: { movement_type: "in", quantity: 1 } })).status,
        400,
      );
      assert.equal(
        (await apiJson(baseUrl, `/materials/${badId}/transfer`, { method: "POST", token: storekeeperToken, body: { quantity: 1, to_project_id: 2 } })).status,
        400,
      );
      assert.equal(
        (await apiJson(baseUrl, `/suppliers/${badId}`, { token: procurementToken })).status,
        400,
      );
      assert.equal(
        (await apiJson(baseUrl, `/suppliers/${badId}`, { method: "PUT", token: procurementToken, body: { name: "X" } })).status,
        400,
      );
      assert.equal(
        (await apiJson(baseUrl, `/suppliers/${badId}`, { method: "DELETE", token: procurementToken })).status,
        400,
      );
    }

    // Invalid query parameters rejected with 400
    assert.equal(
      (await apiJson(baseUrl, "/materials?supplierId=abc", { token: storekeeperToken })).status,
      400,
    );
    assert.equal(
      (await apiJson(baseUrl, "/materials?supplierId=-2", { token: storekeeperToken })).status,
      400,
    );
    assert.equal(
      (await apiJson(baseUrl, "/materials?search=a&search=b", { token: storekeeperToken })).status,
      400,
    );
    assert.equal(
      (await apiJson(baseUrl, `/materials?category=${"x".repeat(81)}`, { token: storekeeperToken })).status,
      400,
    );
    assert.equal(
      (await apiJson(baseUrl, "/suppliers?search=a&search=b", { token: procurementToken })).status,
      400,
    );

    // Empty / non-object bodies rejected with 400
    assert.equal(
      (await apiJson(baseUrl, "/materials", { method: "POST", token: storekeeperToken, body: [] })).status,
      400,
    );
    assert.equal(
      (await apiJson(baseUrl, "/materials/1", { method: "PUT", token: storekeeperToken, body: {} })).status,
      400,
    );
    assert.equal(
      (await apiJson(baseUrl, "/suppliers", { method: "POST", token: procurementToken, body: [] })).status,
      400,
    );
    assert.equal(
      (await apiJson(baseUrl, "/suppliers/1", { method: "PUT", token: procurementToken, body: {} })).status,
      400,
    );
  });
});

test("material & supplier HTTP CRUD happy paths and payload sanitization work end-to-end", async () => {
  const token = tokenFor(ROLES.STOREKEEPER, 5, 10);
  const queries = [];
  const originalQuery = db.query.bind(db);
  const originalGetConnection = db.getConnection.bind(db);

  const sampleSupplier = {
    id: 3,
    company_id: 10,
    name: "Abay Cement Supply",
    contact_person: "Abebe Kebede",
    email: "sales@abay.et",
    phone: "0911223344",
    address: "Addis Ababa",
  };
  const sampleMaterial = {
    id: 9,
    company_id: 10,
    sku: "CEM-001",
    name: "Portland Cement",
    category: "Cement & Concrete",
    unit: "bags",
    quantity_in_stock: "50.00",
    reorder_level: "20.00",
    unit_cost: "850.00",
    supplier_id: 3,
    supplier_name: "Abay Cement Supply",
  };

  db.query = async (sql, params = []) => {
    queries.push({ sql, params });
    if (sql.startsWith("INSERT INTO suppliers")) {
      return [{ insertId: 3, affectedRows: 1 }];
    }
    if (sql.startsWith("UPDATE suppliers") || sql.startsWith("DELETE FROM suppliers")) {
      return [{ affectedRows: 1 }];
    }
    if (sql.startsWith("INSERT INTO materials")) {
      return [{ insertId: 9, affectedRows: 1 }];
    }
    if (sql.startsWith("UPDATE materials") || sql.startsWith("DELETE FROM materials")) {
      return [{ affectedRows: 1 }];
    }
    if (sql.includes("FROM suppliers WHERE id = ? AND company_id = ?")) {
      return Number(params[0]) === 3 ? [[sampleSupplier]] : [[]];
    }
    if (sql.includes("FROM suppliers WHERE company_id = ?")) {
      return [[sampleSupplier]];
    }
    if (sql.includes("FROM materials m") && sql.includes("WHERE m.id = ?")) {
      return Number(params[0]) === 9 ? [[sampleMaterial]] : [[]];
    }
    if (sql.includes("FROM materials m")) {
      return [[sampleMaterial]];
    }
    if (sql.includes("FROM stock_movements")) {
      return [[{ id: 1, material_id: 9, movement_type: "in", quantity: "10.00" }]];
    }
    return [[]];
  };

  db.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params = []) => {
      queries.push({ sql, params });
      if (sql.includes("SELECT id, quantity_in_stock FROM materials")) {
        return [[{ id: 9, quantity_in_stock: "50.00" }]];
      }
      if (sql.startsWith("INSERT INTO stock_movements")) {
        return [{ insertId: 12 }];
      }
      if (sql.includes("FROM materials m")) {
        return [[{ ...sampleMaterial, quantity_in_stock: "60.00" }]];
      }
      return [{ affectedRows: 1 }];
    },
  });

  try {
    await withServer(async (baseUrl) => {
      // Suppliers CRUD
      const createSup = await apiJson(baseUrl, "/suppliers", {
        method: "POST",
        token,
        body: {
          name: "  Abay Cement Supply  ",
          contact_person: "  Abebe Kebede ",
          email: "  SALES@ABAY.ET ",
          phone: " 0911223344 ",
          address: " Addis Ababa ",
          company_id: 999, // must be ignored
        },
      });
      assert.equal(createSup.status, 201);
      const supInsert = queries.find((q) => q.sql.startsWith("INSERT INTO suppliers"));
      assert.deepEqual(supInsert.params, [
        "10",
        "Abay Cement Supply",
        "Abebe Kebede",
        "sales@abay.et",
        "0911223344",
        "Addis Ababa",
      ]);

      assert.equal((await apiJson(baseUrl, "/suppliers?search=Abay", { token })).status, 200);
      assert.equal((await apiJson(baseUrl, "/suppliers/3", { token })).status, 200);
      assert.equal((await apiJson(baseUrl, "/suppliers/999", { token })).status, 404);
      assert.equal(
        (await apiJson(baseUrl, "/suppliers/3", { method: "PUT", token, body: { email: "" } })).status,
        200,
      );
      assert.equal((await apiJson(baseUrl, "/suppliers/3", { method: "DELETE", token })).status, 200);

      // Materials CRUD
      const createMat = await apiJson(baseUrl, "/materials", {
        method: "POST",
        token,
        body: {
          sku: " CEM-001 ",
          name: " Portland Cement ",
          category: " Cement & Concrete ",
          unit: " bags ",
          quantity_in_stock: "50",
          reorder_level: "20",
          unit_cost: "850",
          supplier_id: "3",
          company_id: 999, // must be ignored
        },
      });
      assert.equal(createMat.status, 201);
      const matInsert = queries.find((q) => q.sql.startsWith("INSERT INTO materials"));
      assert.deepEqual(matInsert.params, [
        "10",
        "CEM-001",
        "Portland Cement",
        "Cement & Concrete",
        "bags",
        50,
        20,
        850,
        3,
      ]);

      assert.equal((await apiJson(baseUrl, "/materials?supplierId=3&search=CEM", { token })).status, 200);
      assert.equal((await apiJson(baseUrl, "/materials/low-stock", { token })).status, 200);
      assert.equal((await apiJson(baseUrl, "/materials/9", { token })).status, 200);
      assert.equal((await apiJson(baseUrl, "/materials/999", { token })).status, 404);
      assert.equal(
        (await apiJson(baseUrl, "/materials/9", { method: "PUT", token, body: { unit_cost: 900 } })).status,
        200,
      );
      assert.equal(
        (await apiJson(baseUrl, "/materials/9/movements", { token })).status,
        200,
      );
      const stockIn = await apiJson(baseUrl, "/materials/9/stock", {
        method: "POST",
        token,
        body: { movement_type: "in", quantity: 10, reference: "  GRN-10  ", notes: "  Delivery  " },
      });
      assert.equal(stockIn.status, 201);
      assert.equal(stockIn.json.data.movement_id, 12);
      const smInsert = queries.find((q) => q.sql.startsWith("INSERT INTO stock_movements"));
      assert.equal(smInsert.params[6], "GRN-10");
      assert.equal(smInsert.params[7], "Delivery");

      assert.equal((await apiJson(baseUrl, "/materials/9", { method: "DELETE", token })).status, 200);
    });
  } finally {
    db.query = originalQuery;
    db.getConnection = originalGetConnection;
  }
});

test("material & supplier services reject invalid fields, protect quantity_in_stock, and map FK conflicts to 409", async () => {
  const originalQuery = db.query.bind(db);

  db.query = async (sql) => {
    if (sql.startsWith("DELETE FROM materials") || sql.startsWith("DELETE FROM suppliers")) {
      const err = new Error("Referenced");
      err.code = "ER_ROW_IS_REFERENCED_2";
      throw err;
    }
    if (sql.startsWith("INSERT INTO materials")) {
      const err = new Error("Duplicate");
      err.code = "ER_DUP_ENTRY";
      throw err;
    }
    if (sql.includes("FROM materials m")) {
      return [[{ id: 9, company_id: 10, sku: "CEM-1", name: "Cement" }]];
    }
    if (sql.includes("FROM suppliers WHERE id = ?")) {
      return [[{ id: 3, company_id: 10, name: "Abay" }]];
    }
    return [[]];
  };

  try {
    // Material validation
    await assert.rejects(
      () => addMaterial({ sku: "A", name: "B", category: "C", unit: "kg", quantity_in_stock: -1 }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => addMaterial({ sku: "A", name: "B", category: "C", unit: "kg", unit_cost: true }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => addMaterial({ sku: "A", name: "B", category: "C", unit: "kg", reorder_level: "abc" }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => addMaterial({ sku: "x".repeat(51), name: "B", category: "C", unit: "kg" }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => addMaterial({ sku: "CEM-1", name: "Cement", category: "C", unit: "bags" }, 10),
      (err) => err.status === 409,
    );
    await assert.rejects(
      () => editMaterial(9, { quantity_in_stock: 100 }, 10),
      (err) => err.status === 400 && /stock movement/i.test(err.message),
    );
    await assert.rejects(
      () => editMaterial(9, { unknown_field: "ignored" }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => removeMaterial(9, 10),
      (err) => err.status === 409,
    );
    await assert.rejects(
      () => recordStockMovement(9, { movement_type: "in", quantity: true }, { companyId: 10, userId: 1 }),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => recordStockMovement(9, { movement_type: "in", quantity: "" }, { companyId: 10, userId: 1 }),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => recordStockMovement(9, { movement_type: "in", quantity: 5, reference: "r".repeat(121) }, { companyId: 10, userId: 1 }),
      (err) => err.status === 400,
    );

    // Supplier validation
    await assert.rejects(
      () => addSupplier({ name: "Test Supplier", email: "not-an-email" }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => addSupplier({ name: "x".repeat(151) }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => editSupplier(3, { email: "bad" }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => editSupplier(3, { unknown_field: "ignored" }, 10),
      (err) => err.status === 400,
    );
    await assert.rejects(
      () => removeSupplier(3, 10),
      (err) => err.status === 409,
    );
  } finally {
    db.query = originalQuery;
  }
});
