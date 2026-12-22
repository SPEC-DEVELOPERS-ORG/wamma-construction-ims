import {
  findAllSuppliers,
  findSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier
} from "../models/supplierModel.js";
import { httpError } from "../utils/httpError.js";

export async function listSuppliers(filters) {
  return findAllSuppliers(filters);
}

export async function getSupplier(id, companyId) {
  const supplier = await findSupplierById(id, companyId);
  if (!supplier) throw httpError(404, "Supplier not found");
  return supplier;
}

export async function addSupplier(payload, companyId) {
  if (!payload?.name || !String(payload.name).trim()) {
    throw httpError(400, "Supplier name is required");
  }
  return createSupplier({ ...payload, companyId, name: String(payload.name).trim() });
}

export async function editSupplier(id, payload, companyId) {
  await getSupplier(id, companyId);
  if (payload.name !== undefined && !String(payload.name).trim()) {
    throw httpError(400, "Supplier name cannot be empty");
  }
  return updateSupplier(id, companyId, payload);
}

export async function removeSupplier(id, companyId) {
  const deleted = await deleteSupplier(id, companyId);
  if (!deleted) throw httpError(404, "Supplier not found");
}
