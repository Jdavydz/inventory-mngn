import { getApiErrorDetails } from "../../utils/apiErrors";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  Eye,
  Download,
  TrendingUp,
  ShoppingCart,
  Users,
  Filter,
  Receipt,
  User,
  CreditCard,
  Calendar,
  Printer,
  Trash2,
} from "lucide-react";
import { DateRangePicker } from "../../components/ui/DateRangePicker";
import { getDefaultRange } from "../../utils/dateRange";
import type { DateRange } from "../../components/ui/DateRangePicker";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge, StatusBadge } from "../../components/ui/Badge";
import { Pagination } from "../../components/ui/Table";
import { Drawer } from "../../components/ui/Drawer";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../hooks/useToast";
import {
  formatCurrency,
  formatDateTime,
  formatDate,
  downloadCSV,
} from "../../utils/helpers";
import { usePagedSales, useCustomers, useDeleteSale, useCreatePosReturn } from "../../hooks/useApi";
import api from "../../lib/api";
import { useDebounce } from "../../hooks/useDebounce";
import { useIndustry } from "../../hooks/useIndustry";
import { usePermissions } from "../../hooks/usePermissions";
import type { Sale } from "../../types";

const PAYMENT_COLORS: Record<string, string> = {
  cash: "success",
  pos: "info",
  transfer: "purple",
  credit: "warning",
};

export default function Sales() {
  const industry = useIndustry();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultRange);
  const [page, setPage] = useState(1);
  const [detailSale, setDetailSale] = useState<Sale | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Sale | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});
  const [returnCustomerId, setReturnCustomerId] = useState("");
  const [refundMethod, setRefundMethod] = useState<"store_credit" | "cash">("store_credit");
  const PAGE_SIZE = 8;

  const debouncedSearch = useDebounce(search, 400);

  const apiParams: Record<string, unknown> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(statusFilter !== "all" && { status: statusFilter }),
    from_date: dateRange.from,
    to_date: dateRange.to,
    page,
    per_page: PAGE_SIZE,
  };

  const { data: salesPage, isLoading } = usePagedSales(apiParams);
  const salesList = salesPage?.items ?? [];

  async function handleExport() {
    try {
      const response = await api.get<{ data: Sale[] }>("/sales", {
        params: {
          ...(debouncedSearch && { search: debouncedSearch }),
          ...(statusFilter !== "all" && { status: statusFilter }),
          from_date: dateRange.from,
          to_date: dateRange.to,
        },
      });
    downloadCSV(
      `sales_${dateRange.from}_${dateRange.to}`,
      response.data.data.map((s) => ({
        Invoice: s.invoiceNumber,
        Date: formatDate(s.createdAt),
        Customer: s.customer?.name ?? "Walk-in",
        "Payment Method": s.paymentMethod,
        Items: s.items.length,
        Subtotal: s.subtotal ?? s.total,
        Discount: s.discount ?? 0,
        Tax: s.tax ?? 0,
        Total: s.total,
        Status: s.status,
      })),
    );
    } catch (error) {
      toast.error(getApiErrorDetails(error).message ?? "Could not export sales.");
    }
  }

  function printReceipt(sale: Sale) {
    const items = (sale.items ?? [])
      .map(
        (it) =>
          `<tr><td style="padding:4px 8px">${it.product?.name ?? "—"}</td><td style="padding:4px 8px;text-align:center">${it.quantity}</td><td style="padding:4px 8px;text-align:right">${formatCurrency(it.unitPrice)}</td><td style="padding:4px 8px;text-align:right;font-weight:600">${formatCurrency(it.total)}</td></tr>`,
      )
      .join("");
    const w = window.open("", "_blank", "width=400,height=600");
    if (!w) return;
    w.document
      .write(`<!DOCTYPE html><html><head><title>Receipt ${sale.invoiceNumber}</title>
    <style>body{font-family:monospace;font-size:12px;margin:20px}h2{text-align:center;margin:0}p{margin:2px 0;text-align:center}table{width:100%;border-collapse:collapse;margin-top:8px}th{background:#f0f0f0;padding:4px 8px;font-size:11px}td{border-top:1px solid #eee}.total{font-weight:bold;font-size:14px}.divider{border-top:1px dashed #999;margin:8px 0}</style>
    </head><body>
    <h2>POS</h2><p>Receipt</p>
    <div class="divider"></div>
    <p><b>Invoice:</b> ${sale.invoiceNumber}</p>
    <p><b>Date:</b> ${formatDateTime(sale.createdAt)}</p>
    <p><b>Customer:</b> ${sale.customer?.name ?? "Walk-in"}</p>
    <p><b>Payment:</b> ${sale.paymentMethod}</p>
    <div class="divider"></div>
    <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${items}</tbody></table>
    <div class="divider"></div>
    <p>Subtotal: ${formatCurrency(sale.subtotal ?? sale.total)}</p>
    ${(sale.discount ?? 0) > 0 ? `<p>Discount: -${formatCurrency(sale.discount ?? 0)}</p>` : ""}
    ${(sale.tax ?? 0) > 0 ? `<p>Tax: ${formatCurrency(sale.tax ?? 0)}</p>` : ""}
    <p class="total">TOTAL: ${formatCurrency(sale.total)}</p>
    <div class="divider"></div>
    <p>Thank you for your purchase!</p>
    </body></html>`);
    w.document.close();
    w.focus();
    w.print();
  }
  const { data: customerList = [] } = useCustomers();
  const deleteSale = useDeleteSale();
  const createPosReturn = useCreatePosReturn();

  async function submitReturn() {
    if (!detailSale) return;
    const items = detailSale.items
      .filter((item) => (returnQuantities[item.id] ?? 0) > 0)
      .map((item) => ({ sale_item_id: item.id, quantity: returnQuantities[item.id] }));
    if (items.length === 0) {
      toast.error("Enter a return quantity for at least one item.");
      return;
    }
    try {
      await createPosReturn.mutateAsync({
        saleId: detailSale.id,
        data: {
          customer_id: detailSale.customerId ?? returnCustomerId,
          refund_method: refundMethod,
          restock: true,
          notes: "POS return",
          items,
        },
      });
      toast.success("Return submitted for approval. Stock and accounting will update when approved.");
      setReturnOpen(false);
      setReturnQuantities({});
    } catch (error) {
      toast.error(getApiErrorDetails(error).message ?? "Could not process this return.");
    }
  }

  function handleDeleteSale(sale: Sale) {
    setDeleteTarget(sale);
  }

  function confirmDeleteSale() {
    if (!deleteTarget) return;
    deleteSale.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDetailSale(null);
        setDeleteTarget(null);
      },
      onError: (error) => {
        const msg =
          getApiErrorDetails(error).message ??
          error?.message ??
          "Failed to delete sale";
        toast.error(msg);
        setDeleteTarget(null);
      },
    });
  }

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading sales…
      </div>
    );

  const filtered = salesList;
  const paginated = filtered;
  const totalRevenue = salesPage?.summary.totalRevenue ?? 0;
  const paidCount = salesPage?.summary.completedCount ?? 0;

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{industry.saleLabel}</h2>
          <p className="text-sm text-slate-500">
            View transactions and process new sales
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            icon={<Download size={16} />}
            size="sm"
            onClick={handleExport}
          >
            Export
          </Button>
          <Button
            icon={<Plus size={16} />}
            onClick={() => navigate("/sales/new")}
            disabled={!can("sales", "add")}
          >
            New Sale
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: "Total Revenue",
            value: formatCurrency(totalRevenue),
            icon: TrendingUp,
            color: "indigo",
          },
          {
            label: "Total Transactions",
            value: salesPage?.total ?? 0,
            icon: ShoppingCart,
            color: "emerald",
          },
          {
            label: "Completed",
            value: paidCount,
            icon: TrendingUp,
            color: "sky",
          },
          {
            label: "Customers",
            value: customerList.length,
            icon: Users,
            color: "violet",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.color === "indigo" ? "bg-indigo-50" : s.color === "emerald" ? "bg-emerald-50" : s.color === "sky" ? "bg-sky-50" : "bg-violet-50"}`}
            >
              <s.icon
                size={18}
                className={
                  s.color === "indigo"
                    ? "text-indigo-600"
                    : s.color === "emerald"
                      ? "text-emerald-600"
                      : s.color === "sky"
                        ? "text-sky-600"
                        : "text-violet-600"
                }
              />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <Card padding="none">
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-xs">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search invoice, customer..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 h-9 rounded-xl bg-slate-50 border border-slate-200 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={15} className="text-slate-400" />
            {["all", "completed", "pending", "partial", "cancelled"].map(
              (s) => (
                <button
                  key={s}
                  onClick={() => {
                    setStatusFilter(s);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${statusFilter === s ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  {s}
                </button>
              ),
            )}
          </div>
          <div className="flex items-center">
            <DateRangePicker
              value={dateRange}
              onChange={(r) => {
                setDateRange(r);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100">
                {[
                  "Invoice #",
                  "Date & Time",
                  "Customer",
                  "Items",
                  "Payment",
                  "Total",
                  "Status",
                  "",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide text-left whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginated.map((sale) => (
                <tr
                  key={sale.id}
                  className="border-b border-slate-50 hover:bg-slate-50 group cursor-pointer"
                  onClick={() => setDetailSale(sale)}
                >
                  <td className="px-5 py-4">
                    <span className="text-sm font-semibold text-indigo-600">
                      {sale.invoiceNumber}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm text-slate-600">
                      {formatDateTime(sale.createdAt)}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {sale.customer?.name ?? "Walk-in Customer"}
                      </p>
                      <p className="text-xs text-slate-500 capitalize">
                        {sale.customer?.type ?? "retail"}
                      </p>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm text-slate-600">
                      {sale.items.length} item{sale.items.length > 1 ? "s" : ""}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <Badge
                      variant={
                        PAYMENT_COLORS[sale.paymentMethod] as
                          | "success"
                          | "info"
                          | "purple"
                          | "warning"
                      }
                      className="capitalize"
                    >
                      {sale.paymentMethod}
                    </Badge>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm font-bold text-slate-900">
                      {formatCurrency(sale.total)}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={sale.status} />
                  </td>
                  <td
                    className="px-5 py-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => setDetailSale(sale)}
                      className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 transition-all"
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-100">
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={salesPage?.total ?? 0}
            onChange={setPage}
          />
        </div>
      </Card>

      {/* ── Sale Invoice Drawer ──────────────────────────────────── */}
      <Drawer
        isOpen={!!detailSale}
        onClose={() => setDetailSale(null)}
        title={`Invoice ${detailSale?.invoiceNumber ?? ""}`}
        subtitle={detailSale ? formatDateTime(detailSale.createdAt) : ""}
        width="md"
      >
        {detailSale && (
          <div className="flex flex-col gap-5">
            {/* Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => printReceipt(detailSale)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 transition-colors"
              >
                <Printer size={13} /> Print Receipt
              </button>
              {can("sales", "delete") && (
                <button
                  onClick={() => handleDeleteSale(detailSale)}
                  disabled={deleteSale.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 transition-colors disabled:opacity-50"
                >
                  <Trash2 size={13} />
                  {deleteSale.isPending ? "Deleting..." : "Delete"}
                </button>
              )}
              {can("sales", "add") && detailSale.status === "completed" && (
                <button
                  onClick={() => {
                    setReturnCustomerId(detailSale.customerId ?? "");
                    setReturnQuantities({});
                    setReturnOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-xs font-medium text-amber-700 transition-colors"
                >
                  Process Return
                </button>
              )}
            </div>
            {/* Status + payment */}
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={detailSale.status} />
              <Badge
                variant={
                  PAYMENT_COLORS[detailSale.paymentMethod] as
                    | "success"
                    | "info"
                    | "purple"
                    | "warning"
                }
                className="capitalize"
              >
                {detailSale.paymentMethod}
              </Badge>
            </div>

            {/* Customer info */}
            <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0">
                <User size={18} className="text-indigo-600" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {detailSale.customer?.name ?? "Walk-in Customer"}
                </p>
                <p className="text-xs text-slate-500 capitalize">
                  {detailSale.customer?.type ?? "retail"} ·{" "}
                  {detailSale.customer?.phone ?? "—"}
                </p>
              </div>
            </div>

            {/* Items table */}
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
                Items
              </p>
              <div className="rounded-xl border border-slate-100 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-3 py-2.5 text-left text-xs text-slate-400 font-semibold">
                        Product
                      </th>
                      <th className="px-3 py-2.5 text-center text-xs text-slate-400 font-semibold">
                        Qty
                      </th>
                      <th className="px-3 py-2.5 text-right text-xs text-slate-400 font-semibold">
                        Price
                      </th>
                      <th className="px-3 py-2.5 text-right text-xs text-slate-400 font-semibold">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailSale.items.map((item, i) => (
                      <tr
                        key={i}
                        className="border-b border-slate-50 last:border-0"
                      >
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {item.product?.name ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 text-center text-slate-600">
                          {item.quantity}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-600">
                          {formatCurrency(item.unitPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                          {formatCurrency(item.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Totals */}
            <div className="bg-slate-50 rounded-xl p-4 flex flex-col gap-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-medium text-slate-900">
                  {formatCurrency(detailSale.subtotal ?? detailSale.total)}
                </span>
              </div>
              {(detailSale.discount ?? 0) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Discount</span>
                  <span className="font-medium text-red-600">
                    -{formatCurrency(detailSale.discount ?? 0)}
                  </span>
                </div>
              )}
              {(detailSale.tax ?? 0) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Tax</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(detailSale.tax ?? 0)}
                  </span>
                </div>
              )}
              <div className="border-t border-slate-200 pt-2 flex justify-between">
                <span className="font-bold text-slate-900">Total</span>
                <span className="font-bold text-indigo-600 text-lg">
                  {formatCurrency(detailSale.total)}
                </span>
              </div>
            </div>

            {/* Meta */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Calendar size={14} />
                <span>{formatDate(detailSale.createdAt)}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <CreditCard size={14} />
                <span className="capitalize">
                  {detailSale.paymentMethod} payment
                </span>
              </div>
              {detailSale.notes && (
                <div className="flex items-start gap-2 text-sm text-slate-500">
                  <Receipt size={14} className="mt-0.5 shrink-0" />
                  <span>{detailSale.notes}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={returnOpen}
        onClose={() => setReturnOpen(false)}
        title={`Return items${detailSale ? ` · ${detailSale.invoiceNumber}` : ""}`}
        footer={(
          <>
            <Button variant="outline" onClick={() => setReturnOpen(false)}>Cancel</Button>
            <Button onClick={submitReturn} disabled={createPosReturn.isPending}>
              {createPosReturn.isPending ? "Submitting…" : "Submit return"}
            </Button>
          </>
        )}
      >
        {detailSale && (
          <div className="flex flex-col gap-4">
            {!detailSale.customerId && (
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                Returning customer
                <select value={returnCustomerId} onChange={(event) => setReturnCustomerId(event.target.value)} className="h-10 rounded-lg border border-slate-200 px-3">
                  <option value="">Select customer…</option>
                  {customerList.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Refund method
              <select value={refundMethod} onChange={(event) => setRefundMethod(event.target.value as "store_credit" | "cash")} className="h-10 rounded-lg border border-slate-200 px-3">
                <option value="store_credit">Store credit</option>
                <option value="cash">Cash refund</option>
              </select>
            </label>
            <div className="divide-y divide-slate-100">
              {detailSale.items.map((item) => (
                <label key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-800">{item.product?.name ?? "Product"}</span>
                    <span className="text-xs text-slate-500">Sold {item.quantity} · {formatCurrency(item.unitPrice)} each</span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={item.quantity}
                    value={returnQuantities[item.id] ?? 0}
                    onChange={(event) => setReturnQuantities((current) => ({
                      ...current,
                      [item.id]: Math.min(item.quantity, Math.max(0, Number(event.target.value))),
                    }))}
                    className="w-20 rounded-lg border border-slate-200 px-2 py-2 text-right"
                    aria-label={`Return quantity for ${item.product?.name ?? "product"}`}
                  />
                </label>
              ))}
            </div>
            <p className="text-xs text-slate-500">Returns require approval before stock and accounting are updated.</p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteSale}
        loading={deleteSale.isPending}
        title="Delete Sale"
        message={`Delete sale ${deleteTarget?.invoiceNumber}? This will reverse all journal entries and restore stock.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
