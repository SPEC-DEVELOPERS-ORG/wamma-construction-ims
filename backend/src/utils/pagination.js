import { httpError } from "./httpError.js";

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
