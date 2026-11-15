import type { User } from "../types";
import api from "../lib/api";
import { useAuthStore } from "../store/authStore";

export function useAuth() {
  const { user, token, isLoading, setAuth, clearAuth, setLoading } =
    useAuthStore();

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      setAuth(data.token, data.user);
      setLoading(false);
      return { success: true };
    } catch (err: unknown) {
      setLoading(false);
      const e = err as {
        response?: {
          status?: number;
          data?: {
            message?: string;
            needs_verification?: boolean;
            email?: string;
          };
        };
      };
      if (e.response?.status === 403 && e.response.data?.needs_verification) {
        return {
          success: false,
          needsVerification: true,
          email: e.response.data.email,
        };
      }
      const msg = e.response?.data?.message ?? "Invalid email or password";
      return { success: false, error: msg };
    }
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      /* ignore */
    }
    clearAuth();
  };

  const setAuthData = (newToken: string, newUser: User) => {
    setAuth(newToken, newUser);
  };

  return {
    user,
    isAuthenticated: !!user && !!token,
    isLoading,
    login,
    logout,
    setAuthData,
  };
}
