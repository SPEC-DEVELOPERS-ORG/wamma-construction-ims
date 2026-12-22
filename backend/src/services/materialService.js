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

const VALID_MOVEMENT_TYPES = new Set(["in", "out", "adjustment"]);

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
  for (const field of ["sku", "name", "category", "unit"]) {
    if (!payload?.[field] || !String(payload[field]).trim()) {
      throw httpError(400, `${field} is required`);
    }
  }
  if (payload.supplier_id) {
    const supplier = await findSupplierById(payload.supplier_id, companyId);
    if (!supplier) throw httpError(404, "Supplier not found");
  }
  try {
    return await createMaterial({ ...payload, company_id: companyId });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Material with this SKU already exists");
    }
    throw err;
  }
}

export async function editMaterial(id, payload, companyId) {
  await getMaterial(id, companyId);
  if (payload.supplier_id !== undefined && payload.supplier_id !== null) {
    const supplier = await findSupplierById(payload.supplier_id, companyId);
    if (!supplier) throw httpError(404, "Supplier not found");
  }
  try {
    return await updateMaterial(id, companyId, payload);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Material with this SKU already exists");
    }
    throw err;
  }
}

export async function removeMaterial(id, companyId) {
  const deleted = await deleteMaterial(id, companyId);
  if (!deleted) throw httpError(404, "Material not found");
}

export async function listMaterialMovements(materialId, companyId, pagination = {}) {
  await getMaterial(materialId, companyId);
  return findStockMovementsByMaterial(materialId, companyId, pagination);
}

export async function recordStockMovement(materialId, payload, { companyId, userId }) {
  const { movement_type, quantity, project_id = null, reference = null, notes = null } = payload;

  if (!VALID_MOVEMENT_TYPES.has(movement_type)) {
    throw httpError(400, "movement_type must be 'in', 'out', or 'adjustment'");
  }
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    throw httpError(400, "quantity must be a positive number");
  }

  return withTransaction(async (conn) => {
    if (project_id !== null && project_id !== undefined) {
      const project = await findProjectByIdForCompany(project_id, companyId, conn);
      if (!project) throw httpError(404, "Project not found for this company");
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
    } else if (movement_type === "adjustment") {
      newStock = qty;
    }

    await conn.query(
      `UPDATE materials SET quantity_in_stock = ? WHERE id = ? AND company_id = ?`,
      [newStock, materialId, companyId]
    );

    const [movementResult] = await conn.query(
      `INSERT INTO stock_movements (company_id, material_id, project_id, movement_type, quantity, resulting_quantity, reference, notes, performed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, materialId, project_id, movement_type, qty, newStock, reference, notes, userId]
    );

    const updated = await findMaterialById(materialId, companyId, conn);
    return { movement_id: movementResult.insertId, material: updated };
  });
}
