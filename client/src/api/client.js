import axios from "axios";

// Empty in development (Vite proxies /api to Express). Set VITE_API_URL when the
// API runs on another address, e.g. VITE_API_URL=https://api.example.com
export const API_URL = import.meta.env.VITE_API_URL || "";

// The login token (JWT) is kept in localStorage so the user stays logged in
// after a refresh. Every request sends it in the Authorization header.
const TOKEN_KEY = "skillswap_token";

export const tokenStore = {
  key: TOKEN_KEY,
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// a request that carried a token was refused -> the login is no longer valid
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const hadToken = Boolean(error.config?.headers?.Authorization);
    const suspended = error.response?.data?.suspended;
    if (hadToken && (status === 401 || (status === 403 && suspended))) {
      window.dispatchEvent(new CustomEvent("auth:expired", { detail: error.response.data?.message }));
    }
    return Promise.reject(error);
  }
);

// turns any axios error into a sentence for the user
export function errorMessage(error, fallback = "Something went wrong.") {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.request && !error.response) return "Cannot reach the server. Is it running?";
  return fallback;
}

// field errors sent by express-validator: { email: "Please enter a valid email address." }
export function fieldErrors(error) {
  const list = error?.response?.data?.errors || [];
  return Object.fromEntries(list.map((e) => [e.field, e.message]));
}

// uploaded files live on the API server
export const fileUrl = (path) => (path ? API_URL + path : "");

export default api;
