import { useContext } from "react";
import { ToastContext } from "../components/ui/toastContext";
import type { ToastContextValue } from "../components/ui/toastContext";

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within <ToastProvider>");
  }
  return context;
}
