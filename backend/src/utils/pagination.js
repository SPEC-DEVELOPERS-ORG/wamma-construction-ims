import AppError from "./AppError.js";
import { httpError } from "./httpError.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Parse and validate standard pagination & sorting query parameters.
 * `sortColumnMap` maps client sort keys to safe SQL column expressions.
 */
export function parsePaginationQuery(
  query = {},
  sortColumnMap = {},
  defaultSortKey = null,
  defaultSortOrder = "desc",
) {
  const rawPage = query.page;
  const rawLimit = query.limit;

  let page = DEFAULT_PAGE;
  if (rawPage !== undefined && rawPage !== "") {
    const parsed = Number(rawPage);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new AppError("Query parameter 'page' must be a positive integer.", 400);
    }
    page = parsed;
  }

  let limit = DEFAULT_LIMIT;
  if (rawLimit !== undefined && rawLimit !== "") {
    const parsed = Number(rawLimit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
      throw new AppError(
        `Query parameter 'limit' must be an integer between 1 and ${MAX_LIMIT}.`,
        400,
      );
    }
    limit = parsed;
  }

  const allowedKeys = Object.keys(sortColumnMap);
  const sortByKey =
    query.sortBy !== undefined && query.sortBy !== ""
      ? String(query.sortBy).trim()
      : defaultSortKey;

  if (sortByKey && allowedKeys.length > 0 && !sortColumnMap[sortByKey]) {
    throw new AppError(
      `Invalid 'sortBy' field. Allowed values: ${allowedKeys.join(", ")}.`,
      400,
    );
  }

  const rawOrder =
    query.sortOrder !== undefined && query.sortOrder !== ""
      ? String(query.sortOrder).trim().toLowerCase()
      : defaultSortOrder.toLowerCase();

  if (rawOrder !== "asc" && rawOrder !== "desc") {
    throw new AppError("Query parameter 'sortOrder' must be 'asc' or 'desc'.", 400);
  }

  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new AppError("Pagination offset exceeds the safe integer range.", 400);
  }

  return {
    page,
    limit,
    offset,
    sortColumn: sortByKey ? sortColumnMap[sortByKey] : null,
    sortOrder: rawOrder.toUpperCase(),
  };
}

/**
 * Build standard pagination metadata for list responses.
 */
export function buildPaginationMeta(total, page, limit) {
  const safeTotal = Number(total) || 0;
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit));
  return {
    total: safeTotal,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

/**
 * Parse simple `page`/`limit` query parameters for inventory/finance list endpoints.
 */
export function parsePagination(query = {}, defaultLimit = 50, maxLimit = 100) {
  let limit = defaultLimit;
  if (query.limit !== undefined && query.limit !== "") {
    const parsedLimit = Number(query.limit);
    if (!Number.isSafeInteger(parsedLimit) || parsedLimit <= 0) {
      throw httpError(400, "Query parameter 'limit' must be a safe positive integer.");
    }
    limit = Math.min(parsedLimit, maxLimit);
  }

  let page = 1;
  if (query.page !== undefined && query.page !== "") {
    const parsedPage = Number(query.page);
    if (!Number.isSafeInteger(parsedPage) || parsedPage <= 0) {
      throw httpError(400, "Query parameter 'page' must be a safe positive integer.");
    }
    page = parsedPage;
  }

  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw httpError(400, "Pagination offset exceeds the safe integer range.");
  }

  return { limit, offset, page };
}
