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

export async function getSupplier(id) {
  const supplier = await findSupplierById(id);
  if (!supplier) throw httpError(404, "Supplier not found");
  return supplier;
}

export async function addSupplier(payload) {
  if (!payload?.name || !String(payload.name).trim()) {
    throw httpError(400, "Supplier name is required");
  }
  return createSupplier({ ...payload, name: String(payload.name).trim() });
}

export async function editSupplier(id, payload) {
  await getSupplier(id);
  if (payload.name !== undefined && !String(payload.name).trim()) {
    throw httpError(400, "Supplier name cannot be empty");
  }
  return updateSupplier(id, payload);
}

export async function removeSupplier(id) {
  const deleted = await deleteSupplier(id);
  if (!deleted) throw httpError(404, "Supplier not found");
}
