import test from "node:test";
import assert from "node:assert/strict";

import db from "../src/config/database.js";
import { updatePurchaseOrderStatus } from "../src/services/purchaseOrderService.js";

function createStatusFixture({
  po = { id: 7, company_id: 10, status: "created" },
  items = [{ material_id: 11, quantity: 5 }],
  initialStock = new Map([
    ["10:11", 20],
    ["10:12", 20],
  ]),
} = {}) {
  const state = {
    queries: [],
    commits: 0,
    rollbacks: 0,
    releases: 0,
    poStatus: po.status,
    stock: new Map(initialStock),
    stockMovements: [],
  };

  const conn = {
    async query(sql, params = []) {
      state.queries.push({ sql, params });

      if (sql.includes("FROM purchase_orders WHERE id = ?") && sql.includes("FOR UPDATE")) {
        if (Number(params[0]) === Number(po.id) && Number(params[1]) === Number(po.company_id)) {
          return [[{ id: po.id, status: state.poStatus }]];
        }
        return [[]];
      }

      if (sql.startsWith("UPDATE purchase_orders SET status = ?")) {
        state.poStatus = params[0];
        return [{ affectedRows: 1 }];
      }

      if (sql.includes("FROM po_items WHERE purchase_order_id = ?")) {
        return [items];
      }

      if (sql.startsWith("UPDATE materials SET quantity_in_stock = quantity_in_stock + ?")) {
        const key = `${params[2]}:${params[1]}`;
        state.stock.set(key, (state.stock.get(key) ?? 0) + Number(params[0]));
        return [{ affectedRows: 1 }];
      }

      if (sql.includes("SELECT quantity_in_stock FROM materials")) {
        const key = `${params[1]}:${params[0]}`;
        return [[{ quantity_in_stock: state.stock.get(key) ?? null }]];
      }

      if (sql.startsWith("INSERT INTO stock_movements")) {
        state.stockMovements.push(params);
        return [{ insertId: 1, affectedRows: 1 }];
      }

      if (sql.includes("FROM purchase_orders po") && sql.includes("WHERE po.id = ?")) {
        return [[{
          id: po.id,
          company_id: po.company_id,
          request_id: 3,
          supplier_id: 5,
          supplier_name: "Supplier",
          created_by: 1,
          order_date: "2026-01-01",
          status: state.poStatus,
          total_amount: 100,
          notes: null,
        }]];
      }

      if (sql.includes("FROM po_items pi")) {
        return [items.map((it, idx) => ({ id: idx + 1, purchase_order_id: po.id, ...it, unit_price: 10 }))];
      }

      throw new Error(`Unexpected SQL: ${sql}`);
    },
    async beginTransaction() {},
    async commit() { state.commits += 1; },
    async rollback() { state.rollbacks += 1; },
    release() { state.releases += 1; },
  };

  const originalQuery = db.query;
  const originalGetConnection = db.getConnection;
  db.query = conn.query.bind(conn);
  db.getConnection = async () => conn;
  return { state, restore() { db.query = originalQuery; db.getConnection = originalGetConnection; } };
}

test("updatePurchaseOrderStatus allows valid transitions and persists status", async () => {
  const fx = createStatusFixture({ po: { id: 7, company_id: 10, status: "created" } });
  try {
    const order = await updatePurchaseOrderStatus(7, { status: "confirmed" }, { companyId: 10, userId: 2 });
    assert.equal(order.status, "confirmed");
    assert.equal(fx.state.commits, 1);
    assert.equal(fx.state.rollbacks, 0);
    assert.equal(fx.state.stockMovements.length, 0);
  } finally { fx.restore(); }
});

test("updatePurchaseOrderStatus rejects invalid transition and rolls back", async () => {
  const fx = createStatusFixture({ po: { id: 7, company_id: 10, status: "created" } });
  try {
    await assert.rejects(
      () => updatePurchaseOrderStatus(7, { status: "delivered" }, { companyId: 10, userId: 2 }),
      (err) => err.status === 400 && /Cannot transition/.test(err.message),
    );
    assert.equal(fx.state.commits, 0);
    assert.equal(fx.state.rollbacks, 1);
  } finally { fx.restore(); }
});

test("updatePurchaseOrderStatus rejects invalid status value", async () => {
  const fx = createStatusFixture();
  try {
    await assert.rejects(
      () => updatePurchaseOrderStatus(7, { status: "bogus" }, { companyId: 10, userId: 2 }),
      (err) => err.status === 400 && /Invalid purchase order status/.test(err.message),
    );
    assert.equal(fx.state.commits, 0);
  } finally { fx.restore(); }
});

test("updatePurchaseOrderStatus on delivered increments stock and records movements", async () => {
  const fx = createStatusFixture({
    po: { id: 7, company_id: 10, status: "confirmed" },
    items: [{ material_id: 11, quantity: 5 }, { material_id: 12, quantity: 3 }],
  });
  try {
    const order = await updatePurchaseOrderStatus(7, { status: "delivered" }, { companyId: 10, userId: 9 });
    assert.equal(order.status, "delivered");
    assert.equal(fx.state.stockMovements.length, 2);
    // SQL: INSERT ... VALUES (?, ?, 'in', ?, ?, ?, 'Delivered from purchase order', ?)
    // params: [companyId, materialId, quantity, resulting_quantity, reference, performedBy]
    assert.deepEqual(fx.state.stockMovements[0], [10, 11, 5, 25, "PO-7", 9]);
    assert.deepEqual(fx.state.stockMovements[1], [10, 12, 3, 23, "PO-7", 9]);
    assert.equal(fx.state.stock.get("10:11"), 25);
    assert.equal(fx.state.stock.get("10:12"), 23);
    assert.equal(fx.state.commits, 1);
  } finally { fx.restore(); }
});

test("updatePurchaseOrderStatus enforces company scoping", async () => {
  const fx = createStatusFixture({ po: { id: 7, company_id: 10, status: "created" } });
  try {
    await assert.rejects(
      () => updatePurchaseOrderStatus(7, { status: "confirmed" }, { companyId: 99, userId: 2 }),
      (err) => err.status === 404,
    );
    assert.equal(fx.state.rollbacks, 1);
  } finally { fx.restore(); }
});
