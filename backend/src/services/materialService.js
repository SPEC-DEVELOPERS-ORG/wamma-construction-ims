import {
  findAllMaterials,
  findMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  findStockMovementsByMaterial
} from "../models/materialModel.js";
import { findSupplierById } from "../models/supplierModel.js";
import { findProjectByIdForCompany } from "../models/projectModel.js";
import { httpError } from "../utils/httpError.js";
import { withTransaction } from "../utils/transaction.js";
import {
  parseNumberInRange,
  parseOptionalPositiveInt,
  parseOptionalString,
  parseRequiredString
} from "../utils/validation.js";

const VALID_MOVEMENT_TYPES = new Set(["in", "out", "transfer", "adjustment"]);
const MAX_DECIMAL_12_2 = 9999999999.99;

function requirePlainObject(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw httpError(400, "Request body must be a JSON object");
  }
}

export async function listMaterials(filters) {
  return findAllMaterials(filters);
}

export async function listLowStockMaterials(companyId, pagination = {}) {
  return findAllMaterials({ companyId, lowStockOnly: true, ...pagination });
}

export async function getMaterial(id, companyId) {
  const material = await findMaterialById(id, companyId);
  if (!material) throw httpError(404, "Material not found");
  return material;
}

export async function addMaterial(payload, companyId) {
  requirePlainObject(payload);
  const sku = parseRequiredString(payload.sku, "sku", { max: 50 });
  const name = parseRequiredString(payload.name, "name", { max: 150 });
  const category = parseRequiredString(payload.category, "category", { max: 80 });
  const unit = parseRequiredString(payload.unit, "unit", { max: 30 });
  const quantity_in_stock =
    payload.quantity_in_stock === undefined || payload.quantity_in_stock === null
      ? 0
      : parseNumberInRange(payload.quantity_in_stock, "quantity_in_stock", {
          min: 0,
          max: MAX_DECIMAL_12_2
        });
  const reorder_level =
    payload.reorder_level === undefined || payload.reorder_level === null
      ? 0
      : parseNumberInRange(payload.reorder_level, "reorder_level", {
          min: 0,
          max: MAX_DECIMAL_12_2
        });
  const unit_cost =
    payload.unit_cost === undefined || payload.unit_cost === null
      ? 0
      : parseNumberInRange(payload.unit_cost, "unit_cost", {
          min: 0,
          max: MAX_DECIMAL_12_2
        });
  const supplier_id = parseOptionalPositiveInt(payload.supplier_id, "supplier_id") ?? null;

  if (supplier_id !== null) {
    const supplier = await findSupplierById(supplier_id, companyId);
    if (!supplier) throw httpError(404, "Supplier not found");
  }
  try {
    return await createMaterial({
      company_id: companyId,
      sku,
      name,
      category,
      unit,
      quantity_in_stock,
      reorder_level,
      unit_cost,
      supplier_id
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Material with this SKU already exists");
    }
    throw err;
  }
}

export async function editMaterial(id, payload, companyId) {
  requirePlainObject(payload);
  await getMaterial(id, companyId);

  if (payload.quantity_in_stock !== undefined) {
    throw httpError(400, "Use stock movement endpoints to change quantity_in_stock");
  }

  const updates = {};
  if (payload.sku !== undefined) {
    updates.sku = parseRequiredString(payload.sku, "sku", { max: 50 });
  }
  if (payload.name !== undefined) {
    updates.name = parseRequiredString(payload.name, "name", { max: 150 });
  }
  if (payload.category !== undefined) {
    updates.category = parseRequiredString(payload.category, "category", { max: 80 });
  }
  if (payload.unit !== undefined) {
    updates.unit = parseRequiredString(payload.unit, "unit", { max: 30 });
  }
  if (payload.reorder_level !== undefined) {
    updates.reorder_level = parseNumberInRange(payload.reorder_level, "reorder_level", {
      min: 0,
      max: MAX_DECIMAL_12_2
    });
  }
  if (payload.unit_cost !== undefined) {
    updates.unit_cost = parseNumberInRange(payload.unit_cost, "unit_cost", {
      min: 0,
      max: MAX_DECIMAL_12_2
    });
  }
  if (payload.supplier_id !== undefined) {
    updates.supplier_id = parseOptionalPositiveInt(payload.supplier_id, "supplier_id");
  }

  if (Object.keys(updates).length === 0) {
    throw httpError(400, "At least one valid material field must be provided for update");
  }

  if (updates.supplier_id !== undefined && updates.supplier_id !== null) {
    const supplier = await findSupplierById(updates.supplier_id, companyId);
    if (!supplier) throw httpError(404, "Supplier not found");
  }
  try {
    return await updateMaterial(id, companyId, updates);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Material with this SKU already exists");
    }
    throw err;
  }
}

export async function removeMaterial(id, companyId) {
  try {
    const deleted = await deleteMaterial(id, companyId);
    if (!deleted) throw httpError(404, "Material not found");
  } catch (err) {
    if (err.code === "ER_ROW_IS_REFERENCED_2" || err.errno === 1451) {
      throw httpError(
        409,
        "Cannot delete material that is referenced by stock movements, requests, or purchase orders"
      );
    }
    throw err;
  }
}

export async function listMaterialMovements(materialId, companyId, pagination = {}) {
  await getMaterial(materialId, companyId);
  return findStockMovementsByMaterial(materialId, companyId, pagination);
}

export async function recordStockMovement(materialId, payload, { companyId, userId }) {
  requirePlainObject(payload);
  const { movement_type, quantity } = payload;

  if (typeof movement_type !== "string" || !VALID_MOVEMENT_TYPES.has(movement_type)) {
    throw httpError(400, "movement_type must be 'in', 'out', 'transfer', or 'adjustment'");
  }
  if (
    quantity === undefined ||
    quantity === null ||
    typeof quantity === "boolean" ||
    typeof quantity === "object" ||
    (typeof quantity === "string" && !quantity.trim())
  ) {
    throw httpError(400, "quantity must be a positive number");
  }
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0 || qty > MAX_DECIMAL_12_2) {
    throw httpError(400, "quantity must be a positive number");
  }

  const project_id = parseOptionalPositiveInt(payload.project_id, "project_id") ?? null;
  const from_project_id =
    parseOptionalPositiveInt(payload.from_project_id, "from_project_id") ?? null;
  const to_project_id = parseOptionalPositiveInt(payload.to_project_id, "to_project_id") ?? null;
  const reference = parseOptionalString(payload.reference, "reference", { max: 120 }) ?? null;
  const notes = parseOptionalString(payload.notes, "notes", { max: 5000 }) ?? null;

  if (movement_type === "transfer") {
    if (from_project_id === null && to_project_id === null) {
      throw httpError(400, "Transfer requires at least one of from_project_id or to_project_id");
    }
    if (from_project_id !== null && to_project_id !== null && from_project_id === to_project_id) {
      throw httpError(400, "from_project_id and to_project_id must be different");
    }
  }

  return withTransaction(async (conn) => {
    if (project_id !== null && project_id !== undefined) {
      const project = await findProjectByIdForCompany(project_id, companyId, conn);
      if (!project) throw httpError(404, "Project not found for this company");
    }
    if (from_project_id !== null && from_project_id !== undefined) {
      const fromProject = await findProjectByIdForCompany(from_project_id, companyId, conn);
      if (!fromProject) throw httpError(404, "Source project not found for this company");
    }
    if (to_project_id !== null && to_project_id !== undefined) {
      const toProject = await findProjectByIdForCompany(to_project_id, companyId, conn);
      if (!toProject) throw httpError(404, "Destination project not found for this company");
    }

    const [rows] = await conn.query(
      `SELECT id, quantity_in_stock FROM materials WHERE id = ? AND company_id = ? FOR UPDATE`,
      [materialId, companyId]
    );
    const material = rows[0];
    if (!material) throw httpError(404, "Material not found");

    const currentStock = Number(material.quantity_in_stock);
    let newStock = currentStock;

    if (movement_type === "in") {
      newStock = currentStock + qty;
    } else if (movement_type === "out") {
      if (qty > currentStock) {
        throw httpError(400, `Insufficient stock: available ${currentStock}, requested ${qty}`);
      }
      newStock = currentStock - qty;
    } else if (movement_type === "transfer") {
      if (from_project_id !== null && from_project_id !== undefined) {
        const [allocRows] = await conn.query(
          `SELECT id, quantity_allocated
           FROM project_materials
           WHERE project_id = ? AND material_id = ?
           ORDER BY id ASC
           FOR UPDATE`,
          [from_project_id, materialId]
        );
        const availableAtSource = allocRows.reduce(
          (sum, row) => sum + Number(row.quantity_allocated),
          0
        );
        if (qty > availableAtSource) {
          throw httpError(
            400,
            `Insufficient stock at source project: available ${availableAtSource}, requested ${qty}`
          );
        }

        let remainingToConsume = qty;
        for (const row of allocRows) {
          if (remainingToConsume <= 0) break;
          const rowQty = Number(row.quantity_allocated);
          if (rowQty <= remainingToConsume) {
            await conn.query(`DELETE FROM project_materials WHERE id = ?`, [row.id]);
            remainingToConsume -= rowQty;
          } else {
            await conn.query(
              `UPDATE project_materials SET quantity_allocated = ? WHERE id = ?`,
              [rowQty - remainingToConsume, row.id]
            );
            remainingToConsume = 0;
          }
        }
      }

      if (from_project_id === null || from_project_id === undefined) {
        // Warehouse -> project site transfer deducts from central stock
        if (qty > currentStock) {
          throw httpError(400, `Insufficient stock for transfer: available ${currentStock}, requested ${qty}`);
        }
        newStock = currentStock - qty;
      } else if (to_project_id === null || to_project_id === undefined) {
        // Project site -> warehouse return adds back to central stock
        newStock = currentStock + qty;
      }
      // Site -> site transfer keeps central warehouse stock unchanged
    } else if (movement_type === "adjustment") {
      newStock = qty;
    }

    if (newStock !== currentStock || movement_type === "adjustment") {
      await conn.query(
        `UPDATE materials SET quantity_in_stock = ? WHERE id = ? AND company_id = ?`,
        [newStock, materialId, companyId]
      );
    }

    if (movement_type === "transfer" && to_project_id !== null && to_project_id !== undefined) {
      await conn.query(
        `INSERT INTO project_materials (project_id, material_id, allocated_by, quantity_allocated)
         VALUES (?, ?, ?, ?)`,
        [to_project_id, materialId, userId, qty]
      );
    }

    const effectiveProjectId =
      movement_type === "transfer" ? (to_project_id ?? from_project_id ?? project_id) : project_id;

    const [movementResult] = await conn.query(
      `INSERT INTO stock_movements (company_id, material_id, project_id, movement_type, quantity, resulting_quantity, reference, notes, performed_by, from_project_id, to_project_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        materialId,
        effectiveProjectId,
        movement_type,
        qty,
        newStock,
        reference,
        notes,
        userId,
        movement_type === "transfer" ? from_project_id : null,
        movement_type === "transfer" ? to_project_id : null
      ]
    );

    const updated = await findMaterialById(materialId, companyId, conn);
    return { movement_id: movementResult.insertId, material: updated };
  });
}

export async function transferMaterialStock(materialId, payload, authContext) {
  return recordStockMovement(
    materialId,
    { ...payload, movement_type: "transfer" },
    authContext
  );
}
