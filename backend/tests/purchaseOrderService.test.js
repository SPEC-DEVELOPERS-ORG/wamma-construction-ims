import test from "node:test";
import assert from "node:assert/strict";

import db from "../src/config/database.js";
import { createPurchaseOrder } from "../src/services/purchaseOrderService.js";

function createDbFixture({
  suppliers = [],
  requests = [],
  requestItems = [],
  materials = [],
  ordered = [],
} = {}) {
  const state = {
    queries: [],
    insertedOrders: [],
    insertedItems: [],
    commits: 0,
    rollbacks: 0,
    releases: 0,
  };

  const conn = {
    async query(sql, params = []) {
      state.queries.push({ sql, params });

      if (sql.includes("FROM suppliers WHERE id = ?")) {
        const supplier = suppliers.find(
          (s) => Number(s.id) === Number(params[0]) && Number(s.company_id) === Number(params[1]),
        );
        return [supplier ? [supplier] : []];
      }

      if (sql.includes("FROM material_requests WHERE id = ?")) {
        const request = requests.find(
          (r) => Number(r.id) === Number(params[0]) && Number(r.company_id) === Number(params[1]),
        );
        return [request ? [request] : []];
      }

      if (sql.includes("FROM material_request_items mri")) {
        const [companyId, requestId] = params;
        const rows = requestItems
          .filter((ri) => Number(ri.request_id) === Number(requestId))
          .map((ri) => {
            const material = materials.find(
              (m) => Number(m.id) === Number(ri.material_id) && Number(m.company_id) === Number(companyId),
            );
            if (!material) return null;
            return {
              material_id: ri.material_id,
              quantity: ri.quantity_approved ?? ri.quantity_requested,
              unit_price: material.unit_cost ?? 0,
            };
          })
          .filter(Boolean);
        return [rows];
      }

      if (sql.includes("FROM po_items poi")) {
        const [companyId, requestId] = params;
        const totals = new Map();
        for (const row of ordered) {
          if (Number(row.company_id) !== Number(companyId)) continue;
          if (Number(row.request_id) !== Number(requestId)) continue;
          if (row.status === "cancelled") continue;
          const materialId = Number(row.material_id);
          totals.set(materialId, (totals.get(materialId) || 0) + Number(row.quantity));
        }
        return [[...totals].map(([material_id, ordered_qty]) => ({ material_id, ordered_qty }))];
      }

      if (sql.startsWith("SELECT id FROM materials WHERE id = ?")) {
        const material = materials.find(
          (m) => Number(m.id) === Number(params[0]) && Number(m.company_id) === Number(params[1]),
        );
        return [material ? [material] : []];
      }

      if (sql.startsWith("INSERT INTO purchase_orders")) {
        state.insertedOrders.push({ sql, params });
        return [{ insertId: 501, affectedRows: 1 }];
      }

      if (sql.startsWith("INSERT INTO po_items")) {
        state.insertedItems.push({ sql, params });
        return [{ affectedRows: 1 }];
      }

      if (sql.includes("FROM purchase_orders po") && sql.includes("WHERE po.id = ?")) {
        const order = state.insertedOrders.at(-1);
        if (!order) return [[]];
        const [companyId, requestId, supplierId, createdBy, orderDate, totalAmount, notes] =
          order.params;
        return [[{
          id: params[0],
          company_id: companyId,
          request_id: requestId,
          supplier_id: supplierId,
          created_by: createdBy,
          order_date: orderDate,
          status: "created",
          total_amount: totalAmount,
          notes,
        }]];
      }

      if (sql.includes("FROM po_items pi")) {
        return [state.insertedItems.map((entry) => ({
          id: 1,
          purchase_order_id: entry.params[0],
          material_id: entry.params[1],
          quantity: entry.params[2],
          unit_price: entry.params[3],
        }))];
      }

      throw new Error(`Unexpected SQL: ${sql}`);
    },
    async beginTransaction() {},
    async commit() {
      state.commits += 1;
    },
    async rollback() {
      state.rollbacks += 1;
    },
    release() {
      state.releases += 1;
    },
  };

  const originalQuery = db.query;
  const originalGetConnection = db.getConnection;
  db.query = conn.query.bind(conn);
  db.getConnection = async () => conn;

  return {
    state,
    restore() {
      db.query = originalQuery;
      db.getConnection = originalGetConnection;
    },
  };
}

const BASE_FIXTURE = {
  suppliers: [
    { id: 5, company_id: 10, name: "Steel Suppliers" },
    { id: 5, company_id: 99, name: "Other Company Supplier" },
  ],
  requests: [{ id: 3, company_id: 10, status: "approved" }],
  requestItems: [
    { request_id: 3, material_id: 11, quantity_requested: 10, quantity_approved: 7 },
    { request_id: 3, material_id: 12, quantity_requested: 4, quantity_approved: null },
  ],
  materials: [
    { id: 11, company_id: 10, unit_cost: 12.5 },
    { id: 12, company_id: 10, unit_cost: 8 },
  ],
};

test("createPurchaseOrder derives items from an approved request using reviewer quantities and material costs", async () => {
  const fixture = createDbFixture(BASE_FIXTURE);
  try {
    const order = await createPurchaseOrder(
      { supplier_id: 5, request_id: 3, notes: "First batch" },
      { companyId: 10, userId: 42 },
    );

    const [companyId, requestId, supplierId, createdBy, orderDate, totalAmount, notes] =
      fixture.state.insertedOrders[0].params;
    assert.equal(companyId, 10);
    assert.equal(requestId, 3);
    assert.equal(supplierId, 5);
    assert.equal(createdBy, 42);
    assert.equal(orderDate, null);
    assert.ok(fixture.state.insertedOrders[0].sql.includes("'created'"));
    assert.equal(totalAmount, 7 * 12.5 + 4 * 8);
    assert.equal(notes, "First batch");

    assert.deepEqual(
      fixture.state.insertedItems.map((entry) => entry.params),
      [
        [501, 11, 7, 12.5],
        [501, 12, 4, 8],
      ],
    );
    assert.equal(order.items.length, 2);
    assert.equal(fixture.state.commits, 1);
    assert.equal(fixture.state.rollbacks, 0);
    assert.equal(fixture.state.releases, 1);
    assert.ok(fixture.state.queries.some((q) => q.sql.includes("FOR UPDATE")));
  } finally {
    fixture.restore();
  }
});

test("createPurchaseOrder supports split POs, partial quantity/price overrides, and ignores cancelled POs", async () => {
  const fixture = createDbFixture({
    ...BASE_FIXTURE,
    ordered: [
      { company_id: 10, request_id: 3, status: "created", material_id: 11, quantity: 3 },
      { company_id: 10, request_id: 3, status: "cancelled", material_id: 12, quantity: 99 },
      { company_id: 99, request_id: 3, status: "created", material_id: 12, quantity: 2 },
    ],
  });
  try {
    const order = await createPurchaseOrder(
      {
        supplier_id: 5,
        request_id: 3,
        items: [
          { material_id: 11, quantity: 2, unit_price: 15 },
          { material_id: 12, unit_price: -1 },
          { material_id: 999, quantity: 5, unit_price: 1 },
        ],
      },
      { companyId: 10, userId: 42 },
    );

    assert.deepEqual(
      fixture.state.insertedItems.map((entry) => entry.params),
      [
        [501, 11, 2, 15],
        [501, 12, 4, 8],
      ],
    );
    assert.equal(fixture.state.insertedOrders[0].params[5], 2 * 15 + 4 * 8);
    assert.equal(order.items.length, 2);
    assert.equal(fixture.state.commits, 1);
  } finally {
    fixture.restore();
  }
});

test("createPurchaseOrder rejects quantities above the remaining approved amount and rolls back", async () => {
  const fixture = createDbFixture({
    ...BASE_FIXTURE,
    ordered: [
      { company_id: 10, request_id: 3, status: "confirmed", material_id: 11, quantity: 3 },
    ],
  });
  try {
    await assert.rejects(
      () =>
        createPurchaseOrder(
          {
            supplier_id: 5,
            request_id: 3,
            items: [{ material_id: 11, quantity: 5 }],
          },
          { companyId: 10, userId: 42 },
        ),
      (err) => err.status === 400 && /exceeds remaining approved quantity \(4\)/.test(err.message),
    );
    assert.equal(fixture.state.insertedOrders.length, 0);
    assert.equal(fixture.state.commits, 0);
    assert.equal(fixture.state.rollbacks, 1);
    assert.equal(fixture.state.releases, 1);
  } finally {
    fixture.restore();
  }
});

test("createPurchaseOrder returns 409 when all approved quantities are already ordered", async () => {
  const fixture = createDbFixture({
    ...BASE_FIXTURE,
    ordered: [
      { company_id: 10, request_id: 3, status: "created", material_id: 11, quantity: 7 },
      { company_id: 10, request_id: 3, status: "confirmed", material_id: 12, quantity: 4 },
    ],
  });
  try {
    await assert.rejects(
      () => createPurchaseOrder({ supplier_id: 5, request_id: 3 }, { companyId: 10, userId: 42 }),
      (err) => err.status === 409,
    );
    assert.equal(fixture.state.insertedOrders.length, 0);
    assert.equal(fixture.state.rollbacks, 1);
  } finally {
    fixture.restore();
  }
});

test("createPurchaseOrder enforces request approval and company scoping", async () => {
  const pending = createDbFixture({
    ...BASE_FIXTURE,
    requests: [{ id: 3, company_id: 10, status: "pending" }],
  });
  try {
    await assert.rejects(
      () => createPurchaseOrder({ supplier_id: 5, request_id: 3 }, { companyId: 10, userId: 42 }),
      (err) => err.status === 400,
    );
  } finally {
    pending.restore();
  }

  const otherCompany = createDbFixture(BASE_FIXTURE);
  try {
    await assert.rejects(
      () => createPurchaseOrder({ supplier_id: 5, request_id: 3 }, { companyId: 99, userId: 42 }),
      (err) => err.status === 404,
    );
  } finally {
    otherCompany.restore();
  }
});

test("createPurchaseOrder validates suppliers, standalone items, and material company scoping", async () => {
  const fixture = createDbFixture(BASE_FIXTURE);
  try {
    await assert.rejects(
      () => createPurchaseOrder({ request_id: 3 }, { companyId: 10, userId: 42 }),
      (err) => err.status === 400 && err.message === "supplier_id is required",
    );

    await assert.rejects(
      () => createPurchaseOrder({ supplier_id: 999 }, { companyId: 10, userId: 42 }),
      (err) => err.status === 404 && err.message === "Supplier not found",
    );

    await assert.rejects(
      () => createPurchaseOrder({ supplier_id: 5 }, { companyId: 10, userId: 42 }),
      (err) => err.status === 400 && err.message === "items array is required and cannot be empty",
    );

    await assert.rejects(
      () =>
        createPurchaseOrder(
          { supplier_id: 5, items: [{ material_id: 11, quantity: 0, unit_price: 10 }] },
          { companyId: 10, userId: 42 },
        ),
      (err) => err.status === 400,
    );

    await assert.rejects(
      () =>
        createPurchaseOrder(
          { supplier_id: 5, items: [{ material_id: 11, quantity: 2, unit_price: 10 }] },
          { companyId: 99, userId: 42 },
        ),
      (err) => err.status === 404 && /Material 11 not found for this company/.test(err.message),
    );

    const order = await createPurchaseOrder(
      { supplier_id: 5, items: [{ material_id: 11, quantity: 2, unit_price: 10 }] },
      { companyId: 10, userId: 42 },
    );
    assert.equal(order.items.length, 1);
    assert.equal(fixture.state.insertedOrders[0].params[5], 20);
    assert.equal(fixture.state.commits, 1);
  } finally {
    fixture.restore();
  }
});
