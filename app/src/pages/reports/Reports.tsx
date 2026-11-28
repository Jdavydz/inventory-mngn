import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  TrendingUp,
  BarChart3,
  PieChart as PieChartIcon,
  FileText,
  Printer,
} from "lucide-react";
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { formatCurrency, formatDate } from "../../utils/helpers";
import {
  useDashboardStats,
  useSales,
  useExpenses,
  usePurchases,
  useProducts,
  useStock,
} from "../../hooks/useApi";
import { DateRangePicker } from "../../components/ui/DateRangePicker";
import { filterByDateRange, getDefaultRange } from "../../utils/dateRange";
import type { DateRange } from "../../components/ui/DateRangePicker";
import api from "../../lib/api";

function downloadCSV(filename: string, rows: string[][]): void {
  const escape = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(escape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultRange);
  const [savedRanges, setSavedRanges] = useState<Array<{ name: string; from: string; to: string }>>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem("inventory-report-ranges") ?? "[]");
      if (!Array.isArray(stored)) return [];
      return stored.filter((range): range is { name: string; from: string; to: string } =>
        typeof range?.name === "string" &&
        typeof range?.from === "string" &&
        typeof range?.to === "string",
      );
    } catch {
      return [];
    }
  });

  function saveCurrentRange() {
    const name = window.prompt("Name this report range:")?.trim();
    if (!name) return;
    const next = [...savedRanges.filter((range) => range.name !== name), {
      name,
      from: dateRange.from,
      to: dateRange.to,
    }];
    setSavedRanges(next);
    localStorage.setItem("inventory-report-ranges", JSON.stringify(next));
  }

  function loadSavedRange(name: string) {
    const range = savedRanges.find((saved) => saved.name === name);
    if (range) setDateRange({ from: range.from, to: range.to });
  }

  const { data: statsData } = useDashboardStats();
  const { data: salesData = [] } = useSales();
  const { data: expensesData = [] } = useExpenses();
  const { data: purchasesData = [] } = usePurchases();
  const { data: productsData = [] } = useProducts();
  const { data: stockData = [] } = useStock();
  const { data: inventoryReport } = useQuery({
    queryKey: ["inventory-report", dateRange.from, dateRange.to],
    queryFn: () => api.get("/inventory/reports", { params: { from_date: dateRange.from, to_date: dateRange.to } }).then((response) => response.data.data as { stockValuation: number; costOfGoodsSold: number; grossProfit: number; grossMarginPercent: number; deadStock: number; expiryExposure: Array<{ period: string; units: number }> }),
  });

  const filteredSales = filterByDateRange(
    salesData ,
    (s) => s.createdAt,
    dateRange,
  );
  const filteredExpenses = filterByDateRange(
    expensesData ,
    (e) => e.createdAt,
    dateRange,
  );
  const filteredPurchases = filterByDateRange(
    purchasesData ,
    (p) => p.createdAt,
    dateRange,
  );

  const totalRevenue = (filteredSales )
    .filter((s) => s.status === "completed")
    .reduce((a: number, s) => a + (s.total ?? 0), 0);
  const totalExpenses = (filteredExpenses ).reduce(
    (a: number, e) => a + (e.amount ?? 0),
    0,
  );
  const grossProfit = totalRevenue - totalExpenses;
  const profitMargin =
    totalRevenue > 0
      ? `${((grossProfit / totalRevenue) * 100).toFixed(1)}%`
      : "—";

  const REVENUE_CHART_DATA =
    statsData?.revenueTrend?.map((t: { month: string; revenue: number }) => ({
      month: t.month,
      revenue: t.revenue,
    })) ?? [];

  const COLORS = ["#8b1a28", "#10b981", "#f59e0b", "#3b82f6", "#8b5cf6"];
  const CATEGORY_SALES_DATA =
    statsData?.topProducts?.map(
      (p: { name: string; total_revenue: number }, i: number) => ({
        category: p.name,
        value: p.total_revenue,
        color: COLORS[i % COLORS.length],
      }),
    ) ?? [];

  function exportSalesCSV() {
    const rows: string[][] = [
      [
        "Invoice #",
        "Date",
        "Customer",
        "Payment",
        "Subtotal",
        "Discount",
        "Tax",
        "Total",
        "Status",
      ],
    ];
    (filteredSales ).forEach((s) => {
      rows.push([
        s.invoiceNumber ?? "",
        formatDate(s.createdAt),
        s.customer?.name ?? "Walk-in",
        s.paymentMethod ?? "",
        String(s.subtotal ?? s.total ?? 0),
        String(s.discount ?? 0),
        String(s.tax ?? 0),
        String(s.total ?? 0),
        s.status ?? "",
      ]);
    });
    downloadCSV(`sales-report-${dateRange.from}-to-${dateRange.to}.csv`, rows);
  }

  function exportInventoryCSV() {
    const rows: string[][] = [
      [
        "Product",
        "SKU",
        "Category",
        "Cost Price",
        "Selling Price",
        "Reorder Level",
        "Expiry Date",
      ],
    ];
    (productsData ).forEach((p) => {
      rows.push([
        p.name ?? "",
        p.sku ?? "",
        p.category ?? "",
        String(p.costPrice ?? p.unitCost ?? 0),
        String(p.sellingPrice ?? 0),
        String(p.reorderLevel ?? 0),
        p.expiryDate ?? "",
      ]);
    });
    rows.push(
      [],
      ["=== Stock Levels ==="],
      [
        "Product",
        "Location",
        "Qty",
        "Reserved",
        "Available",
        "Batch",
        "Expiry",
      ],
    );
    (stockData ).forEach((s) => {
      rows.push([
        s.product?.name ?? "",
        s.location?.name ?? "",
        String(s.quantity ?? 0),
        String(s.reservedQuantity ?? 0),
        String(s.availableQuantity ?? 0),
        s.batchNumber ?? "",
        s.expiryDate ?? "",
      ]);
    });
    downloadCSV(
      `inventory-report-${new Date().toLocaleDateString("en-CA")}.csv`,
      rows,
    );
  }

  function exportExpensesCSV() {
    const rows: string[][] = [
      ["Date", "Title", "Category", "Amount", "Description"],
    ];
    (filteredExpenses ).forEach((e) => {
      rows.push([
        formatDate(e.createdAt),
        e.title ?? e.name ?? e.description,
        e.category ?? "",
        String(e.amount ?? 0),
        e.description ?? e.notes ?? "",
      ]);
    });
    const total = (filteredExpenses ).reduce(
      (a: number, e) => a + (e.amount ?? 0),
      0,
    );
    rows.push(["", "", "TOTAL", String(total), ""]);
    downloadCSV(
      `expense-report-${dateRange.from}-to-${dateRange.to}.csv`,
      rows,
    );
  }

  function exportPurchasesCSV() {
    const rows: string[][] = [
      ["PO #", "Date", "Supplier", "Location", "Items", "Total", "Status"],
    ];
    (filteredPurchases ).forEach((p) => {
      rows.push([
        p.poNumber ?? String(p.id ?? ""),
        formatDate(p.createdAt),
        p.supplier?.name ?? "",
        p.location?.name ?? "",
        String(p.items?.length ?? 0),
        String(p.total ?? 0),
        p.status ?? "",
      ]);
    });
    downloadCSV(
      `purchase-report-${dateRange.from}-to-${dateRange.to}.csv`,
      rows,
    );
  }

  const REPORT_ACTIONS = [
    {
      icon: TrendingUp,
      label: "Sales Report",
      desc: `${(filteredSales ).length} transactions in range`,
      color: "indigo",
      onExport: exportSalesCSV,
    },
    {
      icon: BarChart3,
      label: "Inventory Report",
      desc: `${(productsData ).length} products tracked`,
      color: "emerald",
      onExport: exportInventoryCSV,
    },
    {
      icon: PieChartIcon,
      label: "Expense Report",
      desc: `${(filteredExpenses ).length} expenses in range`,
      color: "violet",
      onExport: exportExpensesCSV,
    },
    {
      icon: FileText,
      label: "Purchase Report",
      desc: `${(filteredPurchases ).length} orders in range`,
      color: "amber",
      onExport: exportPurchasesCSV,
    },
  ];

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Reports & Analytics
          </h2>
          <p className="text-sm text-slate-500">
            Business performance insights and downloadable reports
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <DateRangePicker value={dateRange} onChange={setDateRange} />
          <select
            aria-label="Saved report ranges"
            defaultValue=""
            onChange={(event) => loadSavedRange(event.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">Saved ranges</option>
            {savedRanges.map((range) => <option key={range.name} value={range.name}>{range.name}</option>)}
          </select>
          <Button variant="outline" size="sm" onClick={saveCurrentRange}>Save range</Button>
          <Button
            icon={<Printer size={16} />}
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            Print
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Revenue",
            value: formatCurrency(totalRevenue),
            positive: true,
          },
          {
            label: "Total Expenses",
            value: formatCurrency(totalExpenses),
            positive: false,
          },
          {
            label: "Gross Profit",
            value: formatCurrency(grossProfit),
            positive: grossProfit >= 0,
          },
          { label: "Profit Margin", value: profitMargin, positive: true },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm"
          >
            <p className="text-xs text-slate-500 mb-1">{kpi.label}</p>
            <p className="text-xl font-extrabold text-slate-900">{kpi.value}</p>
            <span
              className={`text-xs font-medium ${kpi.positive ? "text-emerald-600" : "text-red-500"}`}
            >
              &nbsp;
            </span>
          </div>
        ))}
      </div>

      <Card>
        <div className="mb-4"><h3 className="font-semibold text-slate-900">Inventory and margin insights</h3><p className="text-xs text-slate-500">Server-calculated for {dateRange.from} through {dateRange.to}.</p></div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div><p className="text-xs text-slate-500">Stock valuation</p><p className="mt-1 font-bold text-slate-900">{formatCurrency(inventoryReport?.stockValuation ?? 0)}</p></div>
          <div><p className="text-xs text-slate-500">Cost of goods sold</p><p className="mt-1 font-bold text-slate-900">{formatCurrency(inventoryReport?.costOfGoodsSold ?? 0)}</p></div>
          <div><p className="text-xs text-slate-500">Gross margin</p><p className="mt-1 font-bold text-slate-900">{inventoryReport?.grossMarginPercent ?? 0}%</p></div>
          <div><p className="text-xs text-slate-500">Slow moving stock (90+ days)</p><p className="mt-1 font-bold text-slate-900">{inventoryReport?.deadStock ?? 0} stock lines</p></div>
        </div>
        {(inventoryReport?.expiryExposure?.length ?? 0) > 0 && <p className="mt-4 text-sm text-amber-700">Expiry exposure: {inventoryReport?.expiryExposure.map((bucket) => `${bucket.period}: ${bucket.units} units`).join(" · ")}</p>}
      </Card>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2" padding="none">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">
              Revenue vs Expenses
            </h3>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={REVENUE_CHART_DATA}>
                <defs>
                  <linearGradient id="rG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b1a28" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#8b1a28" stopOpacity={0} />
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
                  }}
                  formatter={(v: unknown) => [
                    formatCurrency(v as number),
                    undefined,
                  ]}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#8b1a28"
                  strokeWidth={2.5}
                  fill="url(#rG)"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#ef4444"
                  strokeWidth={2}
                  fill="none"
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

        <Card padding="none">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">
              Top Products by Revenue
            </h3>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={180}>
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
                  formatter={(v: unknown) => [formatCurrency(v as number), ""]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-1.5 mt-2">
              {CATEGORY_SALES_DATA.map(
                (cat: { category: string; value: number; color: string }) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-slate-600">{cat.category}</span>
                    </div>
                    <span className="font-semibold text-slate-800">
                      {formatCurrency(cat.value)}
                    </span>
                  </div>
                ),
              )}
            </div>
          </div>
        </Card>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">
          Generate Reports
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {REPORT_ACTIONS.map((rt) => (
            <div
              key={rt.label}
              className="bg-white rounded-xl border border-slate-100 p-4 hover:border-indigo-200 hover:shadow-sm transition-all group"
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${rt.color === "indigo" ? "bg-indigo-50 group-hover:bg-indigo-100" : rt.color === "emerald" ? "bg-emerald-50 group-hover:bg-emerald-100" : rt.color === "violet" ? "bg-violet-50 group-hover:bg-violet-100" : "bg-amber-50 group-hover:bg-amber-100"}`}
              >
                <rt.icon
                  size={18}
                  className={
                    rt.color === "indigo"
                      ? "text-indigo-600"
                      : rt.color === "emerald"
                        ? "text-emerald-600"
                        : rt.color === "violet"
                          ? "text-violet-600"
                          : "text-amber-600"
                  }
                />
              </div>
              <p className="text-sm font-semibold text-slate-900">{rt.label}</p>
              <p className="text-xs text-slate-500 mt-0.5">{rt.desc}</p>
              <button
                onClick={rt.onExport}
                className="mt-3 flex items-center gap-1.5 text-xs text-indigo-600 font-medium hover:text-indigo-700 transition-colors"
              >
                <Download size={12} /> Export CSV
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
