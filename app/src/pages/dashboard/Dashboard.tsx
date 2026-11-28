import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
import {
  TrendingUp,
  ShoppingCart,
  Package,
  Users,
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Plus,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, StatCard } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge, StatusBadge } from "../../components/ui/Badge";
import { formatCurrency, formatDate } from "../../utils/helpers";
import { useDashboardStats, useSales, useStock } from "../../hooks/useApi";
import { DateRangePicker } from "../../components/ui/DateRangePicker";
import { filterByDateRange, getDefaultRange } from "../../utils/dateRange";
import type { DateRange } from "../../components/ui/DateRangePicker";
import { useIndustry } from "../../hooks/useIndustry";

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const industry = useIndustry();
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    getDefaultRange(),
  );
  const { data: statsData, isLoading: statsLoading } = useDashboardStats();
  const { data: salesData } = useSales();
  const { data: stockItems = [] } = useStock();

  const now = new Date();
  const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const stockAlerts = (stockItems )
    .filter((s) => {
      const isLowStock =
        s.product && s.availableQuantity <= (s.product.reorderLevel ?? 0);
      const expiry = s.expiryDate ? new Date(s.expiryDate) : null;
      const isExpiring = industry.tracksExpiry && expiry && expiry > now && expiry <= in90Days;
      return isLowStock || isExpiring;
    })
    .map((s) => ({
      name: s.product?.name ?? "Unknown",
      location: s.location?.name ?? "—",
      qty: s.availableQuantity,
      reorderLevel: s.product?.reorderLevel ?? 0,
      issue: (() => {
        const expiry = s.expiryDate ? new Date(s.expiryDate) : null;
        const isExpiring = industry.tracksExpiry && expiry && expiry > now && expiry <= in90Days;
        return isExpiring ? "expiry" : "low";
      })(),
      expiry: s.expiryDate ?? null,
    }))
    .slice(0, 6);

  const PIE_COLORS = ["#8b1a28", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6"];

  // Filter completed sales to the selected date range
  const completedSalesInRange = filterByDateRange(
    (salesData ?? []).filter((s) => s.status === "completed"),
    (s) => s.createdAt,
    dateRange,
  );

  const stats = {
    totalRevenue: completedSalesInRange.reduce(
      (a: number, s) => a + (s.total ?? 0),
      0,
    ),
    totalSales: completedSalesInRange.length,
    revenueChange: statsData?.revenueGrowth ?? 0,
    salesChange: 0,
    totalProducts: statsData?.totalProducts ?? 0,
    lowStockCount: statsData?.lowStock ?? 0,
    expiringProducts: industry.tracksExpiry ? (statsData?.expiringSoon ?? 0) : 0,
    totalCustomers: statsData?.totalCustomers ?? 0,
    customersChange: statsData?.newCustomersThisMonth ?? 0,
    pendingTransfers: 0,
  };

  const REVENUE_CHART_DATA =
    statsData?.revenueTrend?.map((t) => ({
      month: t.month,
      revenue: t.revenue,
      expenses: 0,
    })) ?? [];

  // Bar chart: determine granularity from date span
  const BAR_CHART_DATA = (() => {
    const completed = filterByDateRange(
      (salesData ?? []).filter((s) => s.status === "completed"),
      (s) => s.createdAt,
      dateRange,
    );
    const from = dateRange.from ? new Date(dateRange.from + "T00:00:00") : now;
    const to = dateRange.to ? new Date(dateRange.to + "T23:59:59") : now;
    const spanDays = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;

    if (spanDays <= 1) {
      // Hourly
      return Array.from({ length: 24 }, (_, h) => ({
        label: `${h}h`,
        sales: completed
          .filter((s) => new Date(s.createdAt).getHours() === h)
          .reduce((a: number, s) => a + (s.total ?? 0), 0),
      }));
    }
    if (spanDays <= 31) {
      // Daily
      return Array.from({ length: spanDays }, (_, i) => {
        const d = new Date(from);
        d.setDate(from.getDate() + i);
        const next = new Date(d);
        next.setDate(d.getDate() + 1);
        return {
          label: `${d.getDate()}/${d.getMonth() + 1}`,
          sales: completed
            .filter((s) => {
              const t = new Date(s.createdAt);
              return t >= d && t < next;
            })
            .reduce((a: number, s) => a + (s.total ?? 0), 0),
        };
      });
    }
    if (spanDays <= 90) {
      // Weekly
      const weeks: { label: string; sales: number }[] = [];
      let cur = new Date(from);
      let w = 1;
      while (cur <= to) {
        const next = new Date(cur);
        next.setDate(cur.getDate() + 7);
        const end = next > to ? new Date(to) : new Date(next);
        weeks.push({
          label: `Wk${w++}`,
          sales: completed
            .filter((s) => {
              const t = new Date(s.createdAt);
              return t >= cur && t < end;
            })
            .reduce((a: number, s) => a + (s.total ?? 0), 0),
        });
        cur = new Date(next);
      }
      return weeks;
    }
    // Monthly — use trend data
    return (statsData?.revenueTrend ?? []).map((t) => ({
      label: t.month,
      sales: t.revenue,
    }));
  })();

  const BAR_CHART_TITLE = (() => {
    const from = dateRange.from ? new Date(dateRange.from + "T00:00:00") : now;
    const to = dateRange.to ? new Date(dateRange.to + "T23:59:59") : now;
    const spanDays = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
    if (spanDays <= 1) return "Hourly Sales";
    if (spanDays <= 31) return "Daily Sales";
    if (spanDays <= 90) return "Weekly Sales";
    return "Monthly Sales";
  })();

  const CATEGORY_SALES_DATA =
    statsData?.topProducts?.map((p, i: number) => ({
      name: p.name,
      value: p.total_revenue,
      color: PIE_COLORS[i % PIE_COLORS.length],
    })) ?? [];

  const recentSales = completedSalesInRange.slice(0, 5);

  if (statsLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading dashboard…
      </div>
    );

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {getGreeting()}, {user?.name ?? "there"} 👋
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Here's what's happening with your business today.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DateRangePicker value={dateRange} onChange={setDateRange} />
          <Button
            icon={<Plus size={16} />}
            size="sm"
            onClick={() => navigate("/sales/new")}
          >
            New Sale
          </Button>
        </div>
      </div>

      {/* Alert banners */}
      {(stats.lowStockCount > 0 || stats.expiringProducts > 0 || (statsData?.openServiceOrders ?? 0) > 0) && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {stats.lowStockCount > 0 && (
            <div className="flex items-center gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-xl">
              <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center shrink-0">
                <AlertTriangle size={16} className="text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-amber-800">
                  {stats.lowStockCount} Low Stock Items
                </p>
                <p className="text-xs text-amber-600">
                  Require immediate reorder
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate("/inventory")}
                className="ml-auto shrink-0 bg-amber-100 text-amber-700 hover:bg-amber-200"
              >
                View
              </Button>
            </div>
          )}
          {stats.expiringProducts > 0 && (
            <div className="flex items-center gap-3 p-3.5 bg-red-50 border border-red-200 rounded-xl">
              <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center shrink-0">
                <Calendar size={16} className="text-red-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-red-800">
                  {stats.expiringProducts} Expiring Soon
                </p>
                <p className="text-xs text-red-600">Within the next 90 days</p>
              </div>
              <Button
                variant="danger"
                size="sm"
                onClick={() => navigate("/inventory")}
                className="ml-auto shrink-0 bg-red-100 text-red-700 hover:bg-red-200 shadow-none"
              >
                View
              </Button>
            </div>
          )}
          {stats.pendingTransfers > 0 && (
            <div className="flex items-center gap-3 p-3.5 bg-cyan-50 border border-cyan-200 rounded-xl">
              <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center shrink-0">
                <ArrowLeftRight size={16} className="text-cyan-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-cyan-800">
                  {stats.pendingTransfers} Pending Transfers
                </p>
                <p className="text-xs text-cyan-600">Awaiting approval</p>
              </div>
              <Button
                size="sm"
                onClick={() => navigate("/transfers")}
                className="ml-auto shrink-0 bg-cyan-100 text-cyan-700 hover:bg-cyan-200 shadow-none"
              >
                View
              </Button>
            </div>
          )}
          {(statsData?.openServiceOrders ?? 0) > 0 && industry.hasServiceDesk && (
            <div className="flex items-center gap-3 p-3.5 rounded-xl border border-indigo-200 bg-indigo-50">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100"><Package size={16} className="text-indigo-600" /></div>
              <div><p className="text-sm font-semibold text-indigo-800">{statsData?.openServiceOrders} open service tickets</p><p className="text-xs text-indigo-600">Jobs awaiting attention</p></div>
              <Button size="sm" onClick={() => navigate("/service-orders")} className="ml-auto">View</Button>
            </div>
          )}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Revenue (Period)"
          value={formatCurrency(stats.totalRevenue)}
          change={stats.revenueChange}
          subtitle="vs last period"
          icon={<TrendingUp size={18} className="text-indigo-600" />}
          iconBg="bg-indigo-50"
        />
        <StatCard
          title="Total Sales"
          value={stats.totalSales.toLocaleString()}
          change={stats.salesChange}
          subtitle="transactions"
          icon={<ShoppingCart size={18} className="text-emerald-600" />}
          iconBg="bg-emerald-50"
        />
        <StatCard
          title={industry.itemLabel}
          value={stats.totalProducts.toLocaleString()}
          subtitle={`${stats.lowStockCount} low stock`}
          icon={<Package size={18} className="text-violet-600" />}
          iconBg="bg-violet-50"
        />
        <StatCard
          title="Customers"
          value={stats.totalCustomers.toLocaleString()}
          change={stats.customersChange}
          subtitle="active accounts"
          icon={<Users size={18} className="text-sky-600" />}
          iconBg="bg-sky-50"
        />
      </div>

      <Card>
        <div className="mb-4"><h3 className="font-semibold text-slate-900">Stock and margin signals</h3><p className="text-xs text-slate-500">Current inventory exposure and this month’s sales margin.</p></div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div><p className="text-xs text-slate-500">Inventory at cost</p><p className="mt-1 font-bold">{formatCurrency(statsData?.inventoryValuation ?? 0)}</p></div>
          <div><p className="text-xs text-slate-500">Reorder suggestions</p><p className="mt-1 font-bold">{statsData?.reorderNeeded ?? 0} lines</p></div>
          <div><p className="text-xs text-slate-500">Slow moving (90+ days)</p><p className="mt-1 font-bold">{statsData?.slowMovingStock ?? 0} lines</p></div>
          <div><p className="text-xs text-slate-500">Cost of goods sold</p><p className="mt-1 font-bold">{formatCurrency(statsData?.costOfGoodsSold ?? 0)}</p></div>
          <div><p className="text-xs text-slate-500">Gross profit margin</p><p className="mt-1 font-bold">{statsData?.grossMarginPercent ?? 0}%</p></div>
        </div>
      </Card>

      {/* Charts row */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Revenue chart */}
        <Card className="lg:col-span-2" padding="none">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div>
              <h3 className="font-semibold text-slate-900">Revenue Overview</h3>
              <p className="text-xs text-slate-500">
                Monthly revenue vs expenses
              </p>
            </div>
            <Badge variant="success" dot>
              Live data
            </Badge>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart
                data={REVENUE_CHART_DATA}
                margin={{ top: 5, right: 10, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b1a28" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#8b1a28" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
                  }}
                  formatter={(value: unknown) => [
                    formatCurrency(value as number),
                    undefined,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#8b1a28"
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#ef4444"
                  strokeWidth={2}
                  fill="url(#expGrad)"
                  dot={false}
                  strokeDasharray="4 2"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name="Profit"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="none"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Category pie chart */}
        <Card padding="none">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Sales by Category</h3>
            <p className="text-xs text-slate-500">This period breakdown</p>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie
                  data={CATEGORY_SALES_DATA}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={70}
                  dataKey="value"
                  paddingAngle={3}
                >
                  {CATEGORY_SALES_DATA.map(
                    (entry: { color: string }, i: number) => (
                      <Cell key={i} fill={entry.color} />
                    ),
                  )}
                </Pie>
                <Tooltip
                  formatter={(v: unknown) => [`${v as number}%`, ""]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-1.5 mt-2">
              {CATEGORY_SALES_DATA.slice(0, 4).map(
                (cat: { name: string; value: number; color: string }) => (
                  <div
                    key={cat.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-slate-600 truncate max-w-[120px]">
                        {cat.name}
                      </span>
                    </div>
                    <span className="font-semibold text-slate-800 shrink-0">
                      {formatCurrency(cat.value)}
                    </span>
                  </div>
                ),
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Daily sales bar + recent sales table */}
      <div className="grid lg:grid-cols-5 gap-4">
        {/* Daily sales */}
        <Card className="lg:col-span-2" padding="none">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">{BAR_CHART_TITLE}</h3>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart
                data={BAR_CHART_DATA}
                margin={{ top: 0, right: 0, left: 0, bottom: 0 }}
                barCategoryGap="20%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                  }}
                  formatter={(v: unknown) => [
                    formatCurrency(v as number),
                    "Sales",
                  ]}
                />
                <Bar dataKey="sales" fill="#8b1a28" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Recent sales */}
        <Card className="lg:col-span-3" padding="none">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Recent Sales</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/sales")}
            >
              See all
            </Button>
          </div>
          <div>
            <div className="grid grid-cols-4 px-5 py-2.5 border-b border-slate-50">
              {["Invoice", "Customer", "Amount", "Status"].map((h) => (
                <span
                  key={h}
                  className="text-xs font-semibold text-slate-400 uppercase tracking-wide"
                >
                  {h}
                </span>
              ))}
            </div>
            {recentSales.map((sale) => (
              <div
                key={sale.id}
                className="grid grid-cols-4 px-5 py-3 border-b border-slate-50 hover:bg-slate-50 cursor-pointer transition-colors"
                onClick={() => navigate(`/sales/${sale.id}`)}
              >
                <span className="text-sm font-medium text-indigo-600">
                  {sale.invoiceNumber}
                </span>
                <span className="text-sm text-slate-700 truncate">
                  {sale.customer?.name ?? "Walk-in"}
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {formatCurrency(sale.total)}
                </span>
                <StatusBadge status={sale.status} />
              </div>
            ))}
          </div>
          <div className="px-5 py-3">
            <p className="text-xs text-slate-400">
              Showing {Math.min(5, recentSales.length)} of {recentSales.length}{" "}
              recent transactions
            </p>
          </div>
        </Card>
      </div>

      {/* Bottom row: top products + quick actions */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Quick actions */}
        <Card>
          <h3 className="font-semibold text-slate-900 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                label: "New Sale",
                icon: ShoppingCart,
                color: "indigo",
                path: "/sales/new",
              },
              {
                label: "Add Stock",
                icon: Package,
                color: "emerald",
                path: "/inventory",
              },
              {
                label: "Transfer",
                icon: ArrowLeftRight,
                color: "cyan",
                path: "/transfers",
              },
              {
                label: "Add Customer",
                icon: Users,
                color: "violet",
                path: "/customers",
              },
            ].map((action) => (
              <button
                key={action.label}
                onClick={() => navigate(action.path)}
                className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-dashed transition-all hover:scale-[1.02] cursor-pointer
                  ${action.color === "indigo" ? "border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50" : ""}
                  ${action.color === "emerald" ? "border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50" : ""}
                  ${action.color === "cyan" ? "border-cyan-200 bg-cyan-50/50 hover:bg-cyan-50" : ""}
                  ${action.color === "violet" ? "border-violet-200 bg-violet-50/50 hover:bg-violet-50" : ""}
                `}
              >
                <action.icon
                  size={22}
                  className={`
                  ${action.color === "indigo" ? "text-indigo-600" : ""}
                  ${action.color === "emerald" ? "text-emerald-600" : ""}
                  ${action.color === "cyan" ? "text-cyan-600" : ""}
                  ${action.color === "violet" ? "text-violet-600" : ""}
                `}
                />
                <span className="text-xs font-medium text-slate-700">
                  {action.label}
                </span>
              </button>
            ))}
          </div>
        </Card>

        {/* Expiry & low stock snapshot */}
        <Card className="lg:col-span-2" padding="none">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Stock Alerts</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/inventory")}
            >
              Manage
            </Button>
          </div>
          <div className="divide-y divide-slate-50">
            {stockAlerts.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-400">
                No stock alerts at the moment.
              </div>
            ) : (
              stockAlerts.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50"
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.issue === "low" ? "bg-amber-100" : "bg-red-100"}`}
                  >
                    <AlertTriangle
                      size={14}
                      className={
                        item.issue === "low" ? "text-amber-600" : "text-red-600"
                      }
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500">{item.location}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {item.issue === "low" ? (
                      <>
                        <p className="text-sm font-bold text-amber-600">
                          {item.qty}
                        </p>
                        <p className="text-xs text-slate-400">
                          of {item.reorderLevel} min
                        </p>
                      </>
                    ) : (
                      <>
                        <Badge variant="danger" className="text-xs">
                          Expiring
                        </Badge>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {formatDate(item.expiry!)}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
