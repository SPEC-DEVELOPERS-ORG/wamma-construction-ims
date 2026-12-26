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

const VALID_MOVEMENT_TYPES = new Set(["in", "out", "transfer", "adjustment"]);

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
  const {
    movement_type,
    quantity,
    project_id = null,
    from_project_id = null,
    to_project_id = null,
    reference = null,
    notes = null
  } = payload;

  if (!VALID_MOVEMENT_TYPES.has(movement_type)) {
    throw httpError(400, "movement_type must be 'in', 'out', 'transfer', or 'adjustment'");
  }
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    throw httpError(400, "quantity must be a positive number");
  }

  if (movement_type === "transfer") {
    if (
      (from_project_id === null || from_project_id === undefined) &&
      (to_project_id === null || to_project_id === undefined)
    ) {
      throw httpError(400, "Transfer requires at least one of from_project_id or to_project_id");
    }
    if (
      from_project_id !== null &&
      from_project_id !== undefined &&
      to_project_id !== null &&
      to_project_id !== undefined &&
      Number(from_project_id) === Number(to_project_id)
    ) {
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
