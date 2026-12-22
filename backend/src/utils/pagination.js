import AppError from "./AppError.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function parsePageAndLimit(
  query = {},
  { defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT, clampLimit = false } = {},
) {
  const rawPage = query.page;
  const rawLimit = query.limit;

  let page = DEFAULT_PAGE;
  if (rawPage !== undefined && rawPage !== "") {
    const parsed = Number(rawPage);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new AppError("Query parameter 'page' must be a positive integer.", 400);
    }
    page = parsed;
  }

  let limit = defaultLimit;
  if (rawLimit !== undefined && rawLimit !== "") {
    const parsed = Number(rawLimit);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || (!clampLimit && parsed > maxLimit)) {
      throw new AppError(
        `Query parameter 'limit' must be an integer between 1 and ${maxLimit}.`,
        400,
      );
    }
    limit = clampLimit ? Math.min(parsed, maxLimit) : parsed;
  }

  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new AppError("Pagination offset exceeds the safe integer range.", 400);
  }

  return { page, limit, offset };
}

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
  const { page, limit, offset } = parsePageAndLimit(query);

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
  return parsePageAndLimit(query, { defaultLimit, maxLimit, clampLimit: true });
}
