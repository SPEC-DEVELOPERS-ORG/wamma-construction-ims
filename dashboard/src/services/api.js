import axios from "axios";

export const TOKEN_KEY = "accessToken";
export const REMEMBERED_EMAIL_KEY = "wamma_remembered_email";
export const COMPANY_KEY = "wamma_active_company";
export const UNAUTHORIZED_EVENT = "wamma:unauthorized";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

function tokenStore(remember) {
  return remember ? window.localStorage : window.sessionStorage;
}

export function getAccessToken() {
  return (
    window.sessionStorage.getItem(TOKEN_KEY) ||
    window.localStorage.getItem(TOKEN_KEY) ||
    null
  );
}

export function setAccessToken(token, remember = false) {
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(TOKEN_KEY);
  if (token) {
    tokenStore(remember).setItem(TOKEN_KEY, token);
  }
}

export function clearAccessToken() {
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(TOKEN_KEY);
}

export function setRememberedCompany(company, remember = false) {
  window.sessionStorage.removeItem(COMPANY_KEY);
  window.localStorage.removeItem(COMPANY_KEY);
  if (company && remember) {
    tokenStore(remember).setItem(COMPANY_KEY, JSON.stringify(company));
  }
}

export function getRememberedCompany() {
  const raw =
    window.sessionStorage.getItem(COMPANY_KEY) ||
    window.localStorage.getItem(COMPANY_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearRememberedCompany() {
  window.sessionStorage.removeItem(COMPANY_KEY);
  window.localStorage.removeItem(COMPANY_KEY);
}

export function getRememberedEmail() {
  return (
    window.sessionStorage.getItem(REMEMBERED_EMAIL_KEY) ||
    window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ||
    ""
  );
}

export function setRememberedEmail(email, remember = false) {
  window.sessionStorage.removeItem(REMEMBERED_EMAIL_KEY);
  window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
  if (email && remember) {
    tokenStore(remember).setItem(REMEMBERED_EMAIL_KEY, email);
  }
}

export function getApiErrorMessage(error, fallback = "Request failed.") {
  return error?.response?.data?.message || error?.message || fallback;
}

export function getUserWithAdminFlag(data) {
  const user = data?.user || {};
  return {
    ...user,
    isSystemAdmin: user.isSystemAdmin === true || data?.isSystemAdmin === true,
  };
}

export async function fetchAllPages(
  path,
  params = {},
  { pageSize = 100, maxPages = 100, signal } = {},
) {
  const all = [];
  const seenIds = new Set();
  for (let page = 1; page <= maxPages; page += 1) {
    const res = await api.get(path, {
      params: { ...params, page, limit: pageSize },
      signal,
    });
    const rows = Array.isArray(res.data?.data) ? res.data.data : [];
    for (const row of rows) {
      if (row && row.id !== undefined && row.id !== null) {
        const key = String(row.id);
        if (seenIds.has(key)) continue;
        seenIds.add(key);
      }
      all.push(row);
    }

    const pagination = res.data?.pagination;
    const total = Number(pagination?.total);
    const hasNextPage = pagination?.hasNextPage;
    if (
      rows.length === 0 ||
      hasNextPage === false ||
      (Number.isFinite(total) ? page * pageSize >= total : rows.length < pageSize)
    ) {
      return all;
    }
  }
  throw new Error(`Pagination limit reached for ${path} before all records were loaded.`);
}

function getAuthHeaderToken(config) {
  const header = config?.headers?.Authorization || config?.headers?.authorization;
  if (typeof header !== "string") return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || "");
    const isAuthAttempt = url.includes("/auth/login");
    const isPasswordChange = url.includes("/auth/me/password");
    const requestToken = getAuthHeaderToken(error?.config);
    const currentToken = getAccessToken();
    const isStaleToken =
      Boolean(requestToken && currentToken && requestToken !== currentToken);

    if (status === 401 && !isAuthAttempt && !isPasswordChange && !isStaleToken) {
      clearAccessToken();
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }

    return Promise.reject(error);
  }
);

export default api;
