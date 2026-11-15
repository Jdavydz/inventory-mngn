import { useState } from "react";
import {
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Filter,
  Eye,
  Truck,
  User,
  MapPin,
  Download,
  Trash2,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import { Input, Textarea } from "../../components/ui/Input";
import { Combobox } from "../../components/ui/Combobox";
import { Pagination } from "../../components/ui/Table";
import { Drawer } from "../../components/ui/Drawer";
import { formatDate, downloadCSV } from "../../utils/helpers";
import {
  useTransfers,
  useProducts,
  useLocations,
  useCreateTransfer,
  useUpdateTransferStatus,
  useDeleteTransfer,
} from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import {
  DateRangePicker,
  getDefaultRange,
} from "../../components/ui/DateRangePicker";
import type { DateRange } from "../../components/ui/DateRangePicker";
import { usePermissions } from "../../hooks/usePermissions";
import { useAuth } from "../../context/AuthContext";
import type { StockTransfer, TransferStatus } from "../../types";

interface TItem {
  productId: string;
  quantity: string;
}
const EMPTY_ITEM: TItem = { productId: "", quantity: "" };

export default function Transfers() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const toast = useToast();
  const isScoped =
    !!user?.locationId &&
    user?.role !== "super_admin" &&
    user?.role !== "administrator";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultRange);
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detailT, setDetailT] = useState<StockTransfer | null>(null);
  const [form, setForm] = useState({
    fromLocationId: isScoped ? String(user!.locationId) : "",
    toLocationId: "",
    notes: "",
  });
  const [tItems, setTItems] = useState<TItem[]>([{ ...EMPTY_ITEM }]);
  const [deleteTarget, setDeleteTarget] = useState<StockTransfer | null>(null);
  const PAGE_SIZE = 8;

  const debouncedSearch = useDebounce(search, 400);

  const apiParams: Record<string, any> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(statusFilter !== "all" && { status: statusFilter }),
    from_date: dateRange.from,
    to_date: dateRange.to,
  };

  const { data: transfers = [], isLoading } = useTransfers(apiParams);
  const { data: MOCK_PRODUCTS = [] } = useProducts();
  const { data: MOCK_LOCATIONS = [] } = useLocations();
  const createTransferMut = useCreateTransfer();
  const updateStatusMut = useUpdateTransferStatus();
  const deleteTransfer = useDeleteTransfer();

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading transfers…
      </div>
    );

  const filtered = (transfers as StockTransfer[]).filter((t) => {
    const matchSearch =
      !search || t.transferNumber.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || t.status === statusFilter;
    return matchSearch && matchStatus;
  });
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const updateStatus = async (id: string, status: TransferStatus) => {
    await updateStatusMut.mutateAsync({ id, status });
    if (detailT && detailT.id === id) setDetailT({ ...detailT, status });
  };

  function handleDeleteTransfer(transfer: StockTransfer) {
    setDeleteTarget(transfer);
  }

  function confirmDeleteTransfer() {
    if (!deleteTarget) return;
    deleteTransfer.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDetailT(null);
        setDeleteTarget(null);
      },
      onError: (error: any) => {
        const msg =
          error?.response?.data?.message ??
          error?.message ??
          "Failed to delete transfer";
        toast.error(msg);
        setDeleteTarget(null);
      },
    });
  }

  const handleSave = async () => {
    if (!form.fromLocationId || !form.toLocationId) return;
    setSaving(true);
    const items = tItems
      .filter((i) => i.productId && i.quantity)
      .map((i) => ({
        productId: i.productId,
        requestedQuantity: parseInt(i.quantity) || 0,
      }));
    await createTransferMut.mutateAsync({
      fromLocationId: form.fromLocationId,
      toLocationId: form.toLocationId,
      notes: form.notes,
      items,
    });
    setSaving(false);
    setShowModal(false);
    setForm({
      fromLocationId: isScoped ? String(user!.locationId) : "",
      toLocationId: "",
      notes: "",
    });
    setTItems([{ ...EMPTY_ITEM }]);
  };

  const handleExport = () => {
    downloadCSV(
      "transfers.csv",
      (filtered as StockTransfer[]).map((t) => ({
        "Transfer #": t.transferNumber,
        From: t.fromLocation?.name ?? "",
        To: t.toLocation?.name ?? "",
        Status: t.status,
        Items: t.items?.length ?? 0,
        Date: formatDate(t.requestedAt),
      })),
    );
  };

  const pendingCount = (transfers as StockTransfer[]).filter(
    (t) => t.status === "pending",
  ).length;
  const inTransitCount = (transfers as StockTransfer[]).filter(
    (t) => t.status === "dispatched",
  ).length;
  const completedCount = (transfers as StockTransfer[]).filter(
    (t) => t.status === "received",
  ).length;

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Stock Transfers</h2>
          <p className="text-sm text-slate-500">
            Transfer inventory between locations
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
            onClick={() => setShowModal(true)}
            disabled={!can("transfers", "add")}
          >
            New Transfer
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: "Pending",
            value: pendingCount,
            icon: Clock,
            color: "amber",
          },
          {
            label: "In Transit",
            value: inTransitCount,
            icon: Truck,
            color: "blue",
          },
          {
            label: "Completed",
            value: completedCount,
            icon: CheckCircle,
            color: "emerald",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.color === "amber" ? "bg-amber-50" : s.color === "blue" ? "bg-blue-50" : "bg-emerald-50"}`}
            >
              <s.icon
                size={18}
                className={
                  s.color === "amber"
                    ? "text-amber-600"
                    : s.color === "blue"
                      ? "text-blue-600"
                      : "text-emerald-600"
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
              placeholder="Search transfer #..."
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
            {[
              "all",
              "pending",
              "approved",
              "dispatched",
              "received",
              "cancelled",
            ].map((s) => (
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
                  "Transfer #",
                  "From",
                  "To",
                  "Items",
                  "Requested By",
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
              {paginated.map((t) => (
                <tr
                  key={t.id}
                  className="border-b border-slate-50 hover:bg-slate-50 group"
                >
                  <td className="px-5 py-4">
                    <span className="text-sm font-semibold text-indigo-600">
                      {t.transferNumber}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">
                    {t.fromLocation?.name ?? "—"}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">
                    {t.toLocation?.name ?? "—"}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {t.items.length}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {t.requestedBy?.name ?? "—"}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setDetailT(t)}
                        className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 transition-all"
                      >
                        <Eye size={14} />
                      </button>
                      {t.status === "pending" && (
                        <>
                          <button
                            onClick={() => updateStatus(t.id, "approved")}
                            className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 transition-all"
                            title="Approve"
                          >
                            <CheckCircle size={14} />
                          </button>
                          <button
                            onClick={() => updateStatus(t.id, "cancelled")}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all"
                            title="Reject"
                          >
                            <XCircle size={14} />
                          </button>
                        </>
                      )}
                      {t.status === "approved" && (
                        <button
                          onClick={() => updateStatus(t.id, "dispatched")}
                          className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-all"
                          title="Dispatch"
                        >
                          <Truck size={14} />
                        </button>
                      )}
                      {t.status === "dispatched" && (
                        <button
                          onClick={() => updateStatus(t.id, "received")}
                          className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-600 text-xs font-medium hover:bg-emerald-100 transition-all"
                        >
                          Receive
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
        isOpen={!!detailT}
        onClose={() => setDetailT(null)}
        title={`Transfer ${detailT?.transferNumber ?? ""}`}
        subtitle={detailT ? formatDate(detailT.requestedAt) : ""}
        width="md"
      >
        {detailT && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={detailT.status} />
              {detailT.status === "pending" && (
                <Button
                  size="sm"
                  onClick={() => updateStatus(detailT.id, "approved")}
                >
                  Approve
                </Button>
              )}
              {detailT.status === "pending" && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => updateStatus(detailT.id, "cancelled")}
                >
                  Reject
                </Button>
              )}
              {detailT.status === "approved" && (
                <Button
                  size="sm"
                  onClick={() => updateStatus(detailT.id, "dispatched")}
                >
                  Dispatch
                </Button>
              )}
              {detailT.status === "dispatched" && (
                <Button
                  size="sm"
                  onClick={() => updateStatus(detailT.id, "received")}
                >
                  Mark Received
                </Button>
              )}
              {can("transfers", "delete") && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleDeleteTransfer(detailT)}
                  disabled={deleteTransfer.isPending}
                  className="ml-auto"
                >
                  <Trash2 size={14} />
                  {deleteTransfer.isPending ? "Deleting..." : "Delete"}
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                  <MapPin size={11} /> From
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {detailT.fromLocation?.name ?? "—"}
                </p>
                <p className="text-xs text-slate-500 capitalize">
                  {detailT.fromLocation?.type ?? ""}
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                  <MapPin size={11} /> To
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {detailT.toLocation?.name ?? "—"}
                </p>
                <p className="text-xs text-slate-500 capitalize">
                  {detailT.toLocation?.type ?? ""}
                </p>
              </div>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-400 mb-1 flex items-center gap-1">
                <User size={11} /> Requested By
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {detailT.requestedBy?.name ?? "—"}
              </p>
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
                    </tr>
                  </thead>
                  <tbody>
                    {detailT.items.map((item, i) => (
                      <tr
                        key={i}
                        className="border-b border-slate-50 last:border-0"
                      >
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {item.product?.name ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700 font-bold">
                          {item.requestedQuantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {detailT.notes && (
              <div className="bg-slate-50 rounded-xl p-3 text-sm text-slate-600">
                <p className="text-xs text-slate-400 font-semibold mb-1">
                  Notes
                </p>
                {detailT.notes}
              </div>
            )}
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setForm({
            fromLocationId: isScoped ? String(user!.locationId) : "",
            toLocationId: "",
            notes: "",
          });
          setTItems([{ ...EMPTY_ITEM }]);
        }}
        title="New Stock Transfer"
        size="lg"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Create Transfer
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Combobox
              label="From Location *"
              value={form.fromLocationId}
              onChange={(v) => setForm({ ...form, fromLocationId: v })}
              disabled={isScoped}
              options={
                isScoped
                  ? (MOCK_LOCATIONS as any[])
                      .filter((l) => String(l.id) === String(user!.locationId))
                      .map((l) => ({ value: String(l.id), label: l.name }))
                  : (MOCK_LOCATIONS as any[])
                      .filter((l) => l.isActive !== false)
                      .map((l) => ({ value: String(l.id), label: l.name }))
              }
              placeholder="Search location…"
            />
            <Combobox
              label="To Location *"
              value={form.toLocationId}
              onChange={(v) => setForm({ ...form, toLocationId: v })}
              options={(MOCK_LOCATIONS as any[])
                .filter(
                  (l) =>
                    l.isActive !== false &&
                    String(l.id) !== form.fromLocationId,
                )
                .map((l) => ({ value: String(l.id), label: l.name }))}
              placeholder="Search location…"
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
                  setTItems((prev) => [...prev, { ...EMPTY_ITEM }])
                }
              >
                Add
              </Button>
            </div>
            {tItems.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end mb-2">
                <div className="col-span-8">
                  <Combobox
                    label={idx === 0 ? "Product" : ""}
                    value={item.productId}
                    onChange={(v) =>
                      setTItems((prev) =>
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
                <div className="col-span-3">
                  <Input
                    label={idx === 0 ? "Qty" : ""}
                    type="number"
                    placeholder="0"
                    value={item.quantity}
                    onChange={(e) =>
                      setTItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, quantity: e.target.value } : it,
                        ),
                      )
                    }
                  />
                </div>
                <div className="col-span-1 pb-1">
                  {tItems.length > 1 && (
                    <button
                      onClick={() =>
                        setTItems((prev) => prev.filter((_, i) => i !== idx))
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
          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional notes..."
            rows={2}
          />
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteTransfer}
        loading={deleteTransfer.isPending}
        title="Delete Transfer"
        message={`Delete transfer ${deleteTarget?.transferNumber}? This will reverse all journal entries and stock movements.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
