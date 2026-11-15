import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { User } from "../types";

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setAuth: (token: string, user: User) => void;
  clearAuth: () => void;
  setLoading: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isLoading: false,
      setAuth: (token, user) => set({ token, user }),
      clearAuth: () => set({ token: null, user: null }),
      setLoading: (isLoading) => set({ isLoading }),
    }),
    {
      name: "inventory-auth",
      // sessionStorage: survives page refresh but not browser restart
      storage: createJSONStorage(() => sessionStorage),
      // Only persist user and token — not transient flags
      partialize: (state) => ({ user: state.user, token: state.token }),
    },
  ),
);
