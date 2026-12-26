import axios from 'axios';

export const TOKEN_KEY = 'wcims_access_token';
export const USER_KEY = 'wcims_user';
export const COMPANY_KEY = 'wcims_active_company';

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
    const url = error?.config?.url || '';
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      window.dispatchEvent(new Event('wcims:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
