import {
  listSuppliers,
  getSupplier,
  addSupplier,
  editSupplier,
  removeSupplier
} from "../services/supplierService.js";

import { parsePagination } from "../utils/pagination.js";
import { parseSearchQuery } from "../utils/validation.js";

export async function getAllSuppliers(req, res) {
  const pagination = parsePagination(req.query);
  const search = parseSearchQuery(req.query.search, "search");
  const suppliers = await listSuppliers({
    companyId: req.user.companyId,
    search,
    ...pagination
  });
  res.json({ success: true, data: suppliers });
}

export async function getSupplierById(req, res) {
  const supplier = await getSupplier(Number(req.params.id), req.user.companyId);
  res.json({ success: true, data: supplier });
}

export async function createSupplierHandler(req, res) {
  const supplier = await addSupplier(req.body, req.user.companyId);
  res.status(201).json({ success: true, data: supplier });
}

export async function updateSupplierHandler(req, res) {
  const supplier = await editSupplier(Number(req.params.id), req.body, req.user.companyId);
  res.json({ success: true, data: supplier });
}

export async function deleteSupplierHandler(req, res) {
  await removeSupplier(Number(req.params.id), req.user.companyId);
  res.json({ success: true, message: "Supplier deleted" });
}
