import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ClipboardCheck,
  Wrench,
  Landmark,
  ShoppingCart,
  Truck,
  ArrowLeftRight,
  Users,
  Building2,
  Wallet,
  Receipt,
  BarChart3,
  UserCog,
  Settings,
  ChevronLeft,
  ChevronRight,
  Bell,
  LogOut,
  Menu,
} from "lucide-react";
import { cn, getInitials } from "../../utils/helpers";
import { useAuth } from "../../context/AuthContext";
import { useDashboardStats } from "../../hooks/useApi";
import { usePermissions } from "../../hooks/usePermissions";
import type { PermissionModule } from "../../types";
import { useIndustry } from "../../hooks/useIndustry";
import logo from "../../assets/logo.png";
const NAV_ITEMS: Array<{
  label: string;
  icon: React.ElementType;
  path: string;
  module?: PermissionModule;
  industryOnly?: boolean;
}> = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    path: "/dashboard",
    module: "dashboard",
  },
  {
    label: "Inventory",
    icon: Package,
    path: "/inventory",
    module: "inventory",
  },
  { label: "Stock Operations", icon: ClipboardCheck, path: "/operations", module: "inventory" },
  { label: "Service & Repairs", icon: Wrench, path: "/service-orders", module: "inventory", industryOnly: true },
  { label: "Sales", icon: ShoppingCart, path: "/sales", module: "sales" },
  { label: "Purchases", icon: Truck, path: "/purchases", module: "purchases" },
  {
    label: "Stock Transfer",
    icon: ArrowLeftRight,
    path: "/transfers",
    module: "transfers",
  },
  { label: "Customers", icon: Users, path: "/customers", module: "customers" },
  {
    label: "Suppliers",
    icon: Building2,
    path: "/suppliers",
    module: "suppliers",
  },
  {
    label: "Accounting",
    icon: Landmark,
    path: "/accounting",
    module: "reports",
  },
  { label: "Cash & Expenses", icon: Wallet, path: "/cash", module: "cash" },
  { label: "Expenses", icon: Receipt, path: "/expenses", module: "expenses" },
  { label: "Reports", icon: BarChart3, path: "/reports", module: "reports" },
  { label: "Users", icon: UserCog, path: "/users", module: "users" },
  { label: "Settings", icon: Settings, path: "/settings", module: "settings" },
];

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  administrator: "Administrator",
  cashier: "Cashier",
  store_keeper: "Store Keeper",
};

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const { canViewModule } = usePermissions();
  const industry = useIndustry();
  const { data: statsData } = useDashboardStats();
  const location = useLocation();
  const alertCount =
    (statsData?.lowStock ?? 0) +
    (statsData?.expiringSoon ?? 0) +
    (statsData?.pendingPurchases ?? 0);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div
        className={cn(
          "flex items-center gap-3 px-4 py-5 border-b border-slate-100 shrink-0",
          collapsed && "justify-center px-3",
        )}
      >
        {!collapsed && (
          <div className="overflow-hidden">
            <img src={logo} alt="Logo" className="h-6" />
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        {!collapsed && (
          <p className="px-3 mb-2 text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
            Menu
          </p>
        )}
        <div className="flex flex-col gap-0.5">
          {NAV_ITEMS.filter(
          (item) => (!item.module || canViewModule(item.module)) && (!item.industryOnly || industry.hasServiceDesk),
          ).map((item) => {
            const itemLabel = item.path === "/inventory"
              ? industry.inventoryLabel
              : item.path === "/sales"
                ? industry.saleLabel
                : item.path === "/purchases"
                  ? industry.purchaseLabel
                  : item.path === "/customers"
                    ? industry.customerLabel
                    : item.path === "/suppliers"
                      ? industry.supplierLabel
                      : item.label;
            const active =
              location.pathname === item.path ||
              (item.path !== "/dashboard" &&
                location.pathname.startsWith(item.path));
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onMobileClose}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group",
                  active
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                  collapsed && "justify-center px-2",
                )}
                title={collapsed ? itemLabel : undefined}
              >
                <item.icon size={18} className="shrink-0" />
                {!collapsed && <span className="truncate">{itemLabel}</span>}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Alerts */}
      {!collapsed && alertCount > 0 && (
        <div className="mx-3 mb-3 p-3 rounded-xl bg-indigo-50 border border-indigo-100">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Bell size={14} className="text-indigo-600" />
              <span className="text-xs font-semibold text-indigo-700">
                Alerts
              </span>
            </div>
            <span className="text-xs bg-indigo-600 text-white rounded-full px-1.5 py-0.5">
              {alertCount}
            </span>
          </div>
          {(statsData?.lowStock ?? 0) > 0 && (
            <p className="text-xs text-indigo-600">
              {statsData!.lowStock} item{statsData!.lowStock === 1 ? "" : "s"}{" "}
              low on stock
            </p>
          )}
        </div>
      )}

      {/* User */}
      <div
        className={cn(
          "border-t border-slate-100 p-3 shrink-0",
          collapsed && "flex justify-center",
        )}
      >
        {collapsed ? (
          <div
            className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 text-sm font-bold cursor-pointer"
            title={user?.name}
          >
            {getInitials(user?.name ?? "U")}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 text-sm font-bold shrink-0">
              {getInitials(user?.name ?? "U")}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {user?.name}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {ROLE_LABELS[user?.role ?? ""] ?? user?.role}
              </p>
            </div>
            <button
              onClick={logout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
              title="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={onMobileClose}>
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
        </div>
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 h-full z-50 w-64 bg-[#fbfdfc] border-r border-slate-200 shadow-xl lg:hidden transition-transform duration-300",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <button
          onClick={onMobileClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
        >
          <Menu size={18} />
        </button>
        {renderSidebarContent()}
      </aside>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col h-screen bg-[#fbfdfc] border-r border-slate-200 shrink-0 transition-all duration-300 relative",
          collapsed ? "w-16" : "w-60",
        )}
      >
        {renderSidebarContent()}
        {/* Collapse toggle */}
        <button
          onClick={onToggle}
          className="absolute -right-3.5 top-20 w-7 h-7 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 shadow-sm hover:shadow transition-all z-10"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </aside>
    </>
  );
}
