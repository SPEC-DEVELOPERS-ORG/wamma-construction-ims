import axios from 'axios';

export const TOKEN_KEY = 'wcims_access_token';
export const USER_KEY = 'wcims_user';
export const COMPANY_KEY = 'wcims_active_company';
export const EMAIL_KEY = 'wcims_remembered_email';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

function tokenStore(remember) {
  return remember ? window.localStorage : window.sessionStorage;
}

function readStoredItem(key) {
  return (
    window.sessionStorage.getItem(key) || window.localStorage.getItem(key) || null
  );
}

export function getAccessToken() {
  return readStoredItem(TOKEN_KEY);
}

export function setAccessToken(token, remember = true) {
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

export function setRememberedItem(key, value, remember = true) {
  window.sessionStorage.removeItem(key);
  window.localStorage.removeItem(key);
  if (value) {
    tokenStore(remember).setItem(key, value);
  }
}

export function clearRememberedItem(key) {
  window.sessionStorage.removeItem(key);
  window.localStorage.removeItem(key);
}

export function readRememberedItem(key) {
  return readStoredItem(key);
}

export function getApiErrorMessage(error, fallback = 'Request failed.') {
  return error?.response?.data?.message || error?.message || fallback;
}

export function getUserWithAdminFlag(data) {
  const user = data?.user || {};
  return {
    ...user,
    isSystemAdmin: user.isSystemAdmin === true || data?.isSystemAdmin === true,
  };
}

function getAuthHeaderToken(config) {
  const header = config?.headers?.Authorization || config?.headers?.authorization;
  if (typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

export function responseData(response) {
  return response?.data?.data;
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
    const url = String(error?.config?.url || '');
    const requestToken = getAuthHeaderToken(error?.config);
    const currentToken = getAccessToken();
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');
    const isPasswordChange = url.includes('/auth/me/password');
    // Wrong current password should surface as a validation error, not a session expiry.
    const isStaleToken = requestToken && currentToken && requestToken !== currentToken;

    if (status === 401 && !isAuthAttempt && !isPasswordChange && !isStaleToken) {
      // Only clear session when the failing request used the active token (or no token).
      if (!requestToken || !currentToken || requestToken === currentToken) {
        clearAccessToken();
        window.dispatchEvent(new Event('wcims:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
