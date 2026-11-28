import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  Bell,
  Search,
  Sun,
  Moon,
  LogOut,
  User,
  Settings,
  ChevronDown,
} from "lucide-react";
import { cn, getInitials, formatDateTime } from "../../utils/helpers";
import { useAuth } from "../../context/AuthContext";
import { useDashboardStats } from "../../hooks/useApi";
import { useIndustry } from "../../hooks/useIndustry";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/inventory": "Inventory",
  "/sales": "Sales",
  "/purchases": "Purchases",
  "/transfers": "Stock Transfer",
  "/customers": "Customers",
  "/suppliers": "Suppliers",
  "/cash": "Cash Management",
  "/expenses": "Expenses",
  "/reports": "Reports & Analytics",
  "/users": "User Management",
  "/settings": "Settings",
  "/accounting": "Accounting",
};

interface TopBarProps {
  onMobileMenuOpen: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

export function TopBar({
  onMobileMenuOpen,
  darkMode,
  onToggleDark,
}: TopBarProps) {
  const { user, logout } = useAuth();
  const { data: statsData } = useDashboardStats();
  const industry = useIndustry();
  const location = useLocation();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const lowStock = statsData?.lowStock ?? 0;
  const expiringSoon = statsData?.expiringSoon ?? 0;
  const pendingPurchases = statsData?.pendingPurchases ?? 0;

  const notifications = [
    ...(lowStock > 0
      ? [
          {
            id: 1,
            type: "warning",
            title: "Low Stock Alert",
            desc: `${lowStock} item${lowStock === 1 ? "" : "s"} below reorder level`,
          },
        ]
      : []),
    ...(expiringSoon > 0
      ? [
          {
            id: 2,
            type: "danger",
            title: "Expiry Alert",
            desc: `${expiringSoon} item${expiringSoon === 1 ? "" : "s"} expiring soon`,
          },
        ]
      : []),
    ...(pendingPurchases > 0
      ? [
          {
            id: 3,
            type: "info",
            title: "Pending Purchases",
            desc: `${pendingPurchases} purchase order${pendingPurchases === 1 ? "" : "s"} awaiting processing`,
          },
        ]
      : []),
  ];

  const routeTitle =
    Object.entries(PAGE_TITLES).find(([k]) =>
      location.pathname.startsWith(k),
    )?.[1] ?? "Inventory";
  const title = location.pathname.startsWith("/inventory")
    ? industry.inventoryLabel
    : location.pathname.startsWith("/sales")
      ? industry.saleLabel
      : location.pathname.startsWith("/purchases")
        ? industry.purchaseLabel
        : location.pathname.startsWith("/customers")
          ? industry.customerLabel
          : location.pathname.startsWith("/suppliers")
            ? industry.supplierLabel
            : routeTitle;
  const unread = notifications.length;
  const now = formatDateTime(new Date().toISOString());

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node))
        setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node))
        setProfileOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const notifColors: Record<string, string> = {
    warning: "bg-amber-100 text-amber-600",
    info: "bg-cyan-100 text-cyan-600",
    danger: "bg-red-100 text-red-600",
    success: "bg-emerald-100 text-emerald-600",
  };

  return (
    <header className="h-16 bg-[#fbfdfc] border-b border-slate-200 flex items-center gap-4 px-4 lg:px-6 shrink-0">
      {/* Mobile menu button */}
      <button
        onClick={onMobileMenuOpen}
        className="lg:hidden p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      >
        <Menu size={20} />
      </button>

      {/* Title */}
      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-bold text-slate-900 truncate">{title}</h1>
        <p className="text-xs text-slate-400 hidden sm:block">{now}</p>
      </div>

      {/* Search */}
      <div className="hidden md:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 h-9 min-w-[200px] max-w-xs">
        <Search size={15} className="text-slate-400 shrink-0" />
        <input
          type="text"
          placeholder="Search..."
          className="bg-transparent text-sm outline-none text-slate-700 placeholder:text-slate-400 flex-1 min-w-0"
        />
      </div>

      {/* Dark mode */}
      <button
        onClick={onToggleDark}
        className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        title={darkMode ? "Light mode" : "Dark mode"}
      >
        {darkMode ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      {/* Notifications */}
      <div className="relative" ref={notifRef}>
        <button
          onClick={() => setNotifOpen(!notifOpen)}
          className="relative p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <Bell size={18} />
          {unread > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
              {unread}
            </span>
          )}
        </button>

        {notifOpen && (
          <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 animate-fade-in overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900 text-sm">
                Notifications
              </h3>
              <span className="text-xs bg-red-100 text-red-600 font-medium px-2 py-0.5 rounded-full">
                {unread} new
              </span>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-6 text-sm text-slate-400 text-center">
                  No new alerts
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={cn(
                      "flex gap-3 px-4 py-3 border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer",
                      "bg-indigo-50/40",
                    )}
                  >
                    <div
                      className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold mt-0.5",
                        notifColors[n.type],
                      )}
                    >
                      !
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {n.desc}
                      </p>
                    </div>
                    <div className="w-2 h-2 bg-indigo-500 rounded-full mt-2 shrink-0" />
                  </div>
                ))
              )}
            </div>
            <div className="px-4 py-2.5">
              <button className="text-sm text-indigo-600 font-medium hover:text-indigo-700">
                View all notifications
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Profile */}
      <div className="relative" ref={profileRef}>
        <button
          onClick={() => setProfileOpen(!profileOpen)}
          className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
        >
          <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 text-xs font-bold shrink-0">
            {getInitials(user?.name ?? "U")}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-sm font-semibold text-slate-900 leading-tight max-w-[120px] truncate">
              {user?.name}
            </p>
          </div>
          <ChevronDown size={14} className="text-slate-400" />
        </button>

        {profileOpen && (
          <div className="absolute right-0 top-12 w-52 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 animate-fade-in overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {user?.name}
              </p>
              <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            </div>
            <div className="p-1.5">
              <button
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-700 hover:bg-slate-100 transition-colors"
                onClick={() => {
                  navigate("/settings");
                  setProfileOpen(false);
                }}
              >
                <User size={15} /> My Profile
              </button>
              <button
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-700 hover:bg-slate-100 transition-colors"
                onClick={() => {
                  navigate("/settings");
                  setProfileOpen(false);
                }}
              >
                <Settings size={15} /> Settings
              </button>
              <div className="border-t border-slate-100 my-1" />
              <button
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-red-600 hover:bg-red-50 transition-colors"
                onClick={logout}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
