import axios from "axios";
import { useAuthStore } from "../store/authStore";

const api = axios.create({
  baseURL: "http://localhost:8000/api",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 – clear auth state and redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestPath = error.config?.url ?? "";
    const isPublicAuthRequest = /^\/(?:auth\/(?:login|google|register|verify-email|resend-verification|forgot-password|reset-password)|invitations(?:\/|$))/.test(requestPath);

    if (error.response?.status === 401 && !isPublicAuthRequest) {
      useAuthStore.getState().clearAuth();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export default api;
