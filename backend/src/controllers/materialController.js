import {
  listMaterials,
  listLowStockMaterials,
  getMaterial,
  addMaterial,
  editMaterial,
  removeMaterial,
  listMaterialMovements,
  recordStockMovement,
  transferMaterialStock
} from "../services/materialService.js";

import { parsePagination } from "../utils/pagination.js";
import { parseOptionalPositiveInt, parseSearchQuery } from "../utils/validation.js";

export async function getAllMaterials(req, res) {
  const category = parseSearchQuery(req.query.category, "category", { max: 80 });
  const supplierId = parseOptionalPositiveInt(req.query.supplierId, "supplierId");
  const search = parseSearchQuery(req.query.search, "search");
  const pagination = parsePagination(req.query);
  const materials = await listMaterials({
    companyId: req.user.companyId,
    category,
    supplierId: supplierId ?? undefined,
    search,
    ...pagination
  });
  res.json({ success: true, data: materials });
}

export async function getLowStockMaterials(req, res) {
  const pagination = parsePagination(req.query);
  const materials = await listLowStockMaterials(req.user.companyId, pagination);
  res.json({ success: true, data: materials });
}

export async function getMaterialById(req, res) {
  const material = await getMaterial(Number(req.params.id), req.user.companyId);
  res.json({ success: true, data: material });
}

export async function createMaterialHandler(req, res) {
  const material = await addMaterial(req.body, req.user.companyId);
  res.status(201).json({ success: true, data: material });
}

export async function updateMaterialHandler(req, res) {
  const material = await editMaterial(Number(req.params.id), req.body, req.user.companyId);
  res.json({ success: true, data: material });
}

export async function deleteMaterialHandler(req, res) {
  await removeMaterial(Number(req.params.id), req.user.companyId);
  res.json({ success: true, message: "Material deleted" });
}

export async function getMaterialMovements(req, res) {
  const pagination = parsePagination(req.query);
  const movements = await listMaterialMovements(Number(req.params.id), req.user.companyId, pagination);
  res.json({ success: true, data: movements });
}

export async function createStockMovementHandler(req, res) {
  const result = await recordStockMovement(Number(req.params.id), req.body, {
    companyId: req.user.companyId,
    userId: req.user.id
  });
  res.status(201).json({ success: true, data: result });
}

export async function transferStockHandler(req, res) {
  const result = await transferMaterialStock(Number(req.params.id), req.body, {
    companyId: req.user.companyId,
    userId: req.user.id
  });
  res.status(201).json({ success: true, data: result });
}
