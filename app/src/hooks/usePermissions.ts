import { useAuth } from "../context/AuthContext";
import type { PermissionModule, PermissionAction } from "../types";

const FULL_ACCESS_ROLES = ["super_admin", "administrator"];

const ALL_MODULES: PermissionModule[] = [
  "dashboard",
  "inventory",
  "sales",
  "purchases",
  "transfers",
  "customers",
  "suppliers",
  "cash",
  "expenses",
  "reports",
  "users",
  "settings",
];

export function usePermissions() {
  const { user } = useAuth();

  const isFullAccess = !user || FULL_ACCESS_ROLES.includes(user.role);

  function can(module: PermissionModule, action: PermissionAction): boolean {
    if (isFullAccess) return true;
    const actions = user?.permissions?.[module] ?? [];
    if (action === "view") {
      // view is implied if any action is granted
      return actions.length > 0;
    }
    return actions.includes(action);
  }

  function canViewModule(module: PermissionModule): boolean {
    if (module === "dashboard") return true; // always visible
    return can(module, "view");
  }

  const visibleModules: PermissionModule[] = ALL_MODULES.filter(canViewModule);

  return { can, canViewModule, visibleModules, isFullAccess };
}
