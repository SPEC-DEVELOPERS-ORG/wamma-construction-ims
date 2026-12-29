import {
  findAllSuppliers,
  findSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier
} from "../models/supplierModel.js";
import { httpError } from "../utils/httpError.js";
import {
  parseOptionalString,
  parseRequiredEmail,
  parseRequiredString
} from "../utils/validation.js";

function requirePlainObject(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw httpError(400, "Request body must be a JSON object");
  }
}

function parseOptionalEmail(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") {
    throw httpError(400, "email must be a string");
  }
  if (!value.trim()) return null;
  return parseRequiredEmail(value, "email", 150);
}

export async function listSuppliers(filters) {
  return findAllSuppliers(filters);
}

export async function getSupplier(id, companyId) {
  const supplier = await findSupplierById(id, companyId);
  if (!supplier) throw httpError(404, "Supplier not found");
  return supplier;
}

export async function addSupplier(payload, companyId) {
  requirePlainObject(payload);
  const name = parseRequiredString(payload.name, "Supplier name", { max: 150 });
  const contact_person =
    parseOptionalString(payload.contact_person, "contact_person", { max: 120 }) ?? null;
  const email = parseOptionalEmail(payload.email) ?? null;
  const phone = parseOptionalString(payload.phone, "phone", { max: 30 }) ?? null;
  const address = parseOptionalString(payload.address, "address", { max: 5000 }) ?? null;

  return createSupplier({
    companyId,
    name,
    contact_person,
    email,
    phone,
    address
  });
}

export async function editSupplier(id, payload, companyId) {
  requirePlainObject(payload);
  await getSupplier(id, companyId);

  const updates = {};
  if (payload.name !== undefined) {
    updates.name = parseRequiredString(payload.name, "Supplier name", { max: 150 });
  }
  if (payload.contact_person !== undefined) {
    updates.contact_person = parseOptionalString(payload.contact_person, "contact_person", {
      max: 120
    });
  }
  if (payload.email !== undefined) {
    updates.email = parseOptionalEmail(payload.email);
  }
  if (payload.phone !== undefined) {
    updates.phone = parseOptionalString(payload.phone, "phone", { max: 30 });
  }
  if (payload.address !== undefined) {
    updates.address = parseOptionalString(payload.address, "address", { max: 5000 });
  }

  if (Object.keys(updates).length === 0) {
    throw httpError(400, "At least one valid supplier field must be provided for update");
  }

  return updateSupplier(id, companyId, updates);
}

export async function removeSupplier(id, companyId) {
  try {
    const deleted = await deleteSupplier(id, companyId);
    if (!deleted) throw httpError(404, "Supplier not found");
  } catch (err) {
    if (err.code === "ER_ROW_IS_REFERENCED_2" || err.errno === 1451) {
      throw httpError(409, "Cannot delete supplier that is referenced by purchase orders");
    }
    throw err;
  }
}
