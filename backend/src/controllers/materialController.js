import {
  listMaterials,
  listLowStockMaterials,
  getMaterial,
  addMaterial,
  editMaterial,
  removeMaterial,
  listMaterialMovements,
  recordStockMovement
} from "../services/materialService.js";

import { parsePagination } from "../utils/pagination.js";

export async function getAllMaterials(req, res) {
  const { category, supplierId, search } = req.query;
  const pagination = parsePagination(req.query);
  const materials = await listMaterials({
    category,
    supplierId: supplierId ? Number(supplierId) : undefined,
    search,
    ...pagination
  });
  res.json({ success: true, data: materials });
}

export async function getLowStockMaterials(req, res) {
  const pagination = parsePagination(req.query);
  const materials = await listLowStockMaterials(pagination);
  res.json({ success: true, data: materials });
}

export async function getMaterialById(req, res) {
  const material = await getMaterial(Number(req.params.id));
  res.json({ success: true, data: material });
}

export async function createMaterialHandler(req, res) {
  const material = await addMaterial(req.body);
  res.status(201).json({ success: true, data: material });
}

export async function updateMaterialHandler(req, res) {
  const material = await editMaterial(Number(req.params.id), req.body);
  res.json({ success: true, data: material });
}

export async function deleteMaterialHandler(req, res) {
  await removeMaterial(Number(req.params.id));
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
