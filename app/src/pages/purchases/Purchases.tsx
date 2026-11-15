import { useState } from "react";
import {
  Plus,
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Package,
  Filter,
  Truck,
  DollarSign,
  Download,
  Trash2,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import { Input } from "../../components/ui/Input";
import { Combobox } from "../../components/ui/Combobox";
import { Pagination } from "../../components/ui/Table";
import { Drawer } from "../../components/ui/Drawer";
import { formatCurrency, formatDate, downloadCSV } from "../../utils/helpers";
import {
  usePurchases,
  useSuppliers,
  useProducts,
  useLocations,
  useCreatePurchase,
  useUpdatePurchase,
  useDeletePurchase,
} from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import {
  DateRangePicker,
  getDefaultRange,
} from "../../components/ui/DateRangePicker";
import type { DateRange } from "../../components/ui/DateRangePicker";
import { usePermissions } from "../../hooks/usePermissions";
import type { Purchase, PurchaseStatus } from "../../types";

interface PItem {
  productId: string;
  quantity: string;
  unitCost: string;
}
const EMPTY_ITEM: PItem = { productId: "", quantity: "", unitCost: "" };

export default function Purchases() {
  const { can } = usePermissions();
  const currentUser = useAuthStore((s) => s.user);
  const toast = useToast();
  const isScoped =
    !!currentUser?.locationId &&
    currentUser?.role !== "super_admin" &&
    currentUser?.role !== "administrator";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultRange);
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detailPO, setDetailPO] = useState<Purchase | null>(null);
  const [form, setForm] = useState({
    supplierId: "",
    locationId: isScoped ? String(currentUser!.locationId) : "",
    expectedDate: "",
  });
  const [pItems, setPItems] = useState<PItem[]>([{ ...EMPTY_ITEM }]);
  const [deleteTarget, setDeleteTarget] = useState<Purchase | null>(null);
  const PAGE_SIZE = 8;

  const debouncedSearch = useDebounce(search, 400);

  const apiParams: Record<string, any> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(statusFilter !== "all" && { status: statusFilter }),
    from_date: dateRange.from,
    to_date: dateRange.to,
  };

  const { data: orders = [], isLoading } = usePurchases(apiParams);
  const { data: MOCK_SUPPLIERS = [] } = useSuppliers();
  const { data: MOCK_PRODUCTS = [] } = useProducts();
  const { data: MOCK_LOCATIONS = [] } = useLocations();
  const createPurchaseMut = useCreatePurchase();
  const updatePurchaseMut = useUpdatePurchase();
  const deletePurchase = useDeletePurchase();

  function handleDeletePurchase(purchase: Purchase) {
    setDeleteTarget(purchase);
  }

  function confirmDeletePurchase() {
    if (!deleteTarget) return;
    deletePurchase.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDetailPO(null);
        setDeleteTarget(null);
      },
      onError: (error: any) => {
        const msg =
          error?.response?.data?.message ??
          error?.message ??
          "Failed to delete purchase";
        toast.error(msg);
        setDeleteTarget(null);
      },
    });
  }

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading purchases…
      </div>
    );

  const filtered = (orders as Purchase[]).filter((o) => {
    const ms =
      !search ||
      o.poNumber.toLowerCase().includes(search.toLowerCase()) ||
      (o.supplier?.name ?? "").toLowerCase().includes(search.toLowerCase());
    const mst = statusFilter === "all" || o.status === statusFilter;
    return ms && mst;
  });
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const updateStatus = async (id: string, status: PurchaseStatus) => {
    await updatePurchaseMut.mutateAsync({ id, status });
    if (detailPO && detailPO.id === id) setDetailPO({ ...detailPO, status });
  };

  const handleCreate = async () => {
    if (!form.supplierId || !form.locationId) return;
    setSaving(true);
    try {
      const items = pItems
        .filter((i) => i.productId && i.quantity)
        .map((i) => ({
          productId: i.productId,
          quantity: parseInt(i.quantity) || 0,
          unitCost: parseFloat(i.unitCost) || 0,
        }));
      await createPurchaseMut.mutateAsync({
        supplierId: form.supplierId,
        locationId: form.locationId,
        expectedDate: form.expectedDate || undefined,
        items,
      });
      setShowModal(false);
      setForm({
        supplierId: "",
        locationId: isScoped ? String(currentUser!.locationId) : "",
        expectedDate: "",
      });
      setPItems([{ ...EMPTY_ITEM }]);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    downloadCSV(
      "purchases.csv",
      (filtered as Purchase[]).map((o) => ({
        "PO Number": o.poNumber,
        Supplier: o.supplier?.name ?? "",
        Status: o.status,
        Total: o.total,
        "Expected Date": o.expectedDate ? formatDate(o.expectedDate) : "",
        "Created At": formatDate(o.createdAt),
      })),
    );
  };

  const pendingCount = orders.filter((o: any) => o.status === "pending").length;
  const receivedCount = orders.filter(
    (o: any) => o.status === "received",
  ).length;
  const totalSpend = orders
    .filter((o: any) => o.status === "received")
    .reduce((a: any, o: any) => a + o.total, 0);

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Purchase Orders</h2>
          <p className="text-sm text-slate-500">
            Manage supplier purchase orders
          </p>
        </div>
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
          onClick={() => setShowModal(true)}
          disabled={!can("purchases", "add")}
        >
          New Order
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: "Pending",
            value: pendingCount,
            icon: Package,
            color: "amber",
          },
          {
            label: "Received",
            value: receivedCount,
            icon: CheckCircle,
            color: "emerald",
          },
          {
            label: "Total Spend",
            value: formatCurrency(totalSpend),
            icon: DollarSign,
            color: "indigo",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.color === "amber" ? "bg-amber-50" : s.color === "emerald" ? "bg-emerald-50" : "bg-indigo-50"}`}
            >
              <s.icon
                size={18}
                className={
                  s.color === "amber"
                    ? "text-amber-600"
                    : s.color === "emerald"
                      ? "text-emerald-600"
                      : "text-indigo-600"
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

      <Card padding="none">
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-xs">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search orders..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 h-9 rounded-xl bg-slate-50 border border-slate-200 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter size={15} className="text-slate-400" />
            {["all", "pending", "partial", "received", "cancelled"].map((s) => (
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
            ))}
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
                  "Order #",
                  "Supplier",
                  "Items",
                  "Total",
                  "Order Date",
                  "Status",
                  "Actions",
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
              {paginated.map((o) => (
                <tr
                  key={o.id}
                  className="border-b border-slate-50 hover:bg-slate-50"
                >
                  <td className="px-5 py-4">
                    <span className="text-sm font-semibold text-indigo-600">
                      {o.poNumber}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">
                    {o.supplier?.name ?? "—"}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {o.items.length}
                  </td>
                  <td className="px-5 py-4 text-sm font-bold text-slate-900">
                    {formatCurrency(o.total)}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {formatDate(o.createdAt)}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setDetailPO(o)}
                        className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 transition-all"
                      >
                        <Eye size={14} />
                      </button>
                      {o.status === "pending" && (
                        <button
                          onClick={() => updateStatus(o.id, "received")}
                          className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 transition-all"
                          title="Mark Received"
                        >
                          <CheckCircle size={14} />
                        </button>
                      )}
                      {o.status === "partial" && (
                        <button
                          onClick={() => updateStatus(o.id, "received")}
                          className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 transition-all"
                          title="Mark Received"
                        >
                          <Truck size={14} />
                        </button>
                      )}
                      {(o.status === "pending" || o.status === "partial") && (
                        <button
                          onClick={() => updateStatus(o.id, "cancelled")}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all"
                          title="Cancel"
                        >
                          <XCircle size={14} />
                        </button>
                      )}
                    </div>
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
            total={filtered.length}
            onChange={setPage}
          />
        </div>
      </Card>

      <Drawer
        isOpen={!!detailPO}
        onClose={() => setDetailPO(null)}
        title={`Order ${detailPO?.poNumber ?? ""}`}
        subtitle={
          detailPO
            ? `${detailPO.supplier?.name ?? "—"} · ${formatDate(detailPO.createdAt)}`
            : ""
        }
        width="md"
      >
        {detailPO && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={detailPO.status} />
              {detailPO.status === "pending" && (
                <Button
                  size="sm"
                  onClick={() => updateStatus(detailPO.id, "received")}
                >
                  Mark Received
                </Button>
              )}
              {detailPO.status === "partial" && (
                <Button
                  size="sm"
                  onClick={() => updateStatus(detailPO.id, "received")}
                >
                  Mark Fully Received
                </Button>
              )}
              {(detailPO.status === "pending" ||
                detailPO.status === "partial") && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => updateStatus(detailPO.id, "cancelled")}
                >
                  Cancel
                </Button>
              )}
              {can("purchases", "delete") && (
                <button
                  onClick={() => handleDeletePurchase(detailPO)}
                  disabled={deletePurchase.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 transition-colors disabled:opacity-50"
                >
                  <Trash2 size={13} />
                  {deletePurchase.isPending ? "Deleting..." : "Delete"}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400">Supplier</p>
                <p className="text-sm font-semibold text-slate-900">
                  {detailPO.supplier?.name ?? "—"}
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400">Total Amount</p>
                <p className="text-sm font-bold text-indigo-600">
                  {formatCurrency(detailPO.total)}
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
                Items
              </p>
              <div className="rounded-xl border border-slate-100 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-3 py-2 text-left text-xs text-slate-400 font-semibold">
                        Product
                      </th>
                      <th className="px-3 py-2 text-right text-xs text-slate-400 font-semibold">
                        Qty
                      </th>
                      <th className="px-3 py-2 text-right text-xs text-slate-400 font-semibold">
                        Unit Cost
                      </th>
                      <th className="px-3 py-2 text-right text-xs text-slate-400 font-semibold">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailPO.items.map((item, i) => (
                      <tr
                        key={i}
                        className="border-b border-slate-50 last:border-0"
                      >
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {item.product?.name ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {item.quantity}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {formatCurrency(item.unitCost)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                          {formatCurrency(item.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setForm({
            supplierId: "",
            locationId: isScoped ? String(currentUser!.locationId) : "",
            expectedDate: "",
          });
          setPItems([{ ...EMPTY_ITEM }]);
        }}
        title="New Purchase Order"
        size="lg"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} loading={saving}>
              Create Order
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Combobox
              label="Supplier *"
              value={form.supplierId}
              onChange={(v) => setForm({ ...form, supplierId: v })}
              options={[
                ...MOCK_SUPPLIERS.map((s: any) => ({
                  value: s.id,
                  label: s.name,
                })),
              ]}
              placeholder="Search supplier…"
            />
            <Combobox
              label="Location *"
              value={form.locationId}
              onChange={(v) => setForm({ ...form, locationId: v })}
              disabled={isScoped}
              options={
                isScoped
                  ? (MOCK_LOCATIONS as any[])
                      .filter(
                        (l) => String(l.id) === String(currentUser!.locationId),
                      )
                      .map((l) => ({ value: String(l.id), label: l.name }))
                  : (MOCK_LOCATIONS as any[])
                      .filter((l) => l.isActive !== false)
                      .map((l) => ({
                        value: String(l.id),
                        label: l.name,
                      }))
              }
              placeholder="Search location…"
            />
          </div>
          <div className="grid grid-cols-1 gap-4">
            <Input
              label="Expected Delivery"
              type="date"
              value={form.expectedDate}
              onChange={(e) =>
                setForm({ ...form, expectedDate: e.target.value })
              }
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-slate-700">Products</p>
              <Button
                size="sm"
                variant="outline"
                icon={<Plus size={13} />}
                onClick={() =>
                  setPItems((prev) => [...prev, { ...EMPTY_ITEM }])
                }
              >
                Add
              </Button>
            </div>
            {pItems.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end mb-2">
                <div className="col-span-6">
                  <Combobox
                    label={idx === 0 ? "Product" : ""}
                    value={item.productId}
                    onChange={(v) =>
                      setPItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, productId: v } : it,
                        ),
                      )
                    }
                    options={MOCK_PRODUCTS.map((p: any) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                    placeholder="Search product…"
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    label={idx === 0 ? "Qty" : ""}
                    type="number"
                    placeholder="0"
                    value={item.quantity}
                    onChange={(e) =>
                      setPItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, quantity: e.target.value } : it,
                        ),
                      )
                    }
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    label={idx === 0 ? "Unit Cost" : ""}
                    type="number"
                    placeholder="0.00"
                    value={item.unitCost}
                    onChange={(e) =>
                      setPItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, unitCost: e.target.value } : it,
                        ),
                      )
                    }
                  />
                </div>
                <div className="col-span-1 pb-1">
                  {pItems.length > 1 && (
                    <button
                      onClick={() =>
                        setPItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-red-500 p-1"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="text-right text-sm font-bold text-slate-900">
            Total:{" "}
            {formatCurrency(
              pItems.reduce(
                (a, i) =>
                  a +
                  (parseInt(i.quantity) || 0) * (parseFloat(i.unitCost) || 0),
                0,
              ),
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeletePurchase}
        loading={deletePurchase.isPending}
        title="Delete Purchase Order"
        message={`Delete purchase order ${deleteTarget?.poNumber}? This will reverse all journal entries and stock changes.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
