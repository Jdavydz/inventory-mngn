import React from "react";
import { useState } from "react";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Star,
  Phone,
  Mail,
  Globe,
  Download,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Input, Textarea } from "../../components/ui/Input";
import { Drawer } from "../../components/ui/Drawer";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Pagination } from "../../components/ui/Table";
import { getInitials, downloadCSV } from "../../utils/helpers";
import {
  usePagedApiList,
  useCreateSupplier,
  useUpdateSupplier,
  useDeleteSupplier,
} from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { useIndustry } from "../../hooks/useIndustry";
import { DateRangePicker } from "../../components/ui/DateRangePicker";
import { getDefaultRange } from "../../utils/dateRange";
import type { DateRange } from "../../components/ui/DateRangePicker";
import { usePermissions } from "../../hooks/usePermissions";
import type { Supplier } from "../../types";

const EMPTY: Partial<Supplier> = {
  name: "",
  email: "",
  phone: "",
  address: "",
  contactPerson: "",
  rating: 5,
};

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={12}
          className={
            i <= rating
              ? "text-amber-400 fill-amber-400"
              : "text-slate-200 fill-slate-200"
          }
        />
      ))}
    </div>
  );
}

export default function Suppliers() {
  const industry = useIndustry();
  const { can } = usePermissions();
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultRange);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<Supplier | null>(null);
  const [detailItem, setDetailItem] = useState<Supplier | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState<Partial<Supplier>>({ ...EMPTY });
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const debouncedSearch = useDebounce(search, 400);

  const apiParams: Record<string, unknown> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    from_date: dateRange.from,
    to_date: dateRange.to,
    page,
    per_page: pageSize,
  };

  const { data: supplierPage, isLoading } = usePagedApiList<Supplier>("/suppliers", "suppliers-page", apiParams);
  const suppliers = supplierPage?.items ?? [];
  const createMut = useCreateSupplier();
  const updateMut = useUpdateSupplier();
  const deleteMut = useDeleteSupplier();

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading suppliers…
      </div>
    );

  const filtered = suppliers;

  function handleExport() {
    downloadCSV(
      `suppliers_${dateRange.from}_${dateRange.to}`,
      filtered.map((s) => ({
        Name: s.name,
        Phone: s.phone ?? "",
        Email: s.email ?? "",
        "Contact Person": s.contactPerson ?? "",
        Address: s.address ?? "",
        Rating: s.rating ?? 0,
      })),
    );
  }

  const openAdd = () => {
    setEditItem(null);
    setForm({ ...EMPTY });
    setShowModal(true);
  };
  const openEdit = (s: Supplier) => {
    setEditItem(s);
    setForm({ ...s });
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    if (editItem) {
      await updateMut.mutateAsync({ id: editItem.id, ...form });
      if (detailItem?.id === editItem.id)
        setDetailItem({ ...editItem, ...form } as Supplier);
    } else {
      await createMut.mutateAsync(form);
    }
    setSaving(false);
    setShowModal(false);
    setEditItem(null);
    setForm({ ...EMPTY });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await deleteMut.mutateAsync(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);
  };

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{industry.supplierLabel}</h2>
          <p className="text-sm text-slate-500">
            Manage your {industry.supplierLabel.toLowerCase()} and purchasing contacts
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
            onClick={openAdd}
            disabled={!can("suppliers", "add")}
          >
            Add Supplier
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Suppliers", value: supplierPage?.total ?? 0 },
          {
            label: "Active",
            value: supplierPage?.summary.activeCount ?? 0,
          },
          {
            label: "Top Rated (5★)",
            value: supplierPage?.summary.topRatedCount ?? 0,
          },
          {
            label: "Avg Rating",
            value: supplierPage?.total
              ? `${(supplierPage.summary.averageRating ?? 0).toFixed(1)}★`
              : "—",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm"
          >
            <p className="text-lg font-bold text-slate-900">{s.value}</p>
            <p className="text-xs text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-3 items-center flex-wrap">
        <div className="relative max-w-xs flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search suppliers..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-3 h-9 rounded-xl bg-white border border-slate-200 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <DateRangePicker value={dateRange} onChange={(range) => { setDateRange(range); setPage(1); }} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((s) => (
          <Card
            key={s.id}
            className="group hover:shadow-md transition-all cursor-pointer"
            onClick={() => setDetailItem(s)}
          >
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                {getInitials(s.name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-slate-900 truncate">{s.name}</p>
                <StarRating rating={s.rating ?? 0} />
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                  <Phone size={11} />
                  {s.phone ?? "—"}
                </p>
                {s.contactPerson && (
                  <p className="text-xs text-slate-500 truncate">
                    {s.contactPerson}
                  </p>
                )}
              </div>
            </div>
            <div
              className="flex gap-1 mt-3 pt-3 border-t border-slate-50 opacity-0 group-hover:opacity-100 transition-all"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="sm"
                variant="ghost"
                icon={<Eye size={13} />}
                className="flex-1"
                onClick={() => setDetailItem(s)}
              >
                View
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Edit2 size={13} />}
                className="flex-1"
                onClick={() => openEdit(s)}
                disabled={!can("suppliers", "edit")}
              >
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Trash2 size={13} />}
                className="flex-1 text-red-500 hover:text-red-600"
                onClick={() => setDeleteTarget(s)}
                disabled={!can("suppliers", "delete")}
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Pagination page={page} pageSize={pageSize} total={supplierPage?.total ?? 0} onChange={setPage} />

      <Drawer
        isOpen={!!detailItem}
        onClose={() => setDetailItem(null)}
        title={detailItem?.name ?? ""}
        subtitle={detailItem?.contactPerson ?? "Supplier"}
        width="sm"
      >
        {detailItem && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 p-4 bg-emerald-50 rounded-xl">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold text-xl">
                {getInitials(detailItem.name)}
              </div>
              <div>
                <p className="font-bold text-slate-900">{detailItem.name}</p>
                <StarRating rating={detailItem.rating ?? 0} />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {(
                [
                  [<Phone size={14} />, "Phone", detailItem.phone ?? "—"],
                  [<Mail size={14} />, "Email", detailItem.email ?? "—"],
                  [
                    <Globe size={14} />,
                    "Contact Person",
                    detailItem.contactPerson ?? "—",
                  ],
                ] as [React.ReactNode, string, string][]
              ).map(([icon, label, val]) => (
                <div
                  key={label}
                  className="flex items-center gap-2 bg-slate-50 rounded-xl p-3"
                >
                  <span className="text-slate-400">{icon}</span>
                  <div>
                    <p className="text-xs text-slate-400">{label}</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {val}
                    </p>
                  </div>
                </div>
              ))}
              {detailItem.address && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-400 mb-1">Address</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {detailItem.address}
                  </p>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                icon={<Edit2 size={14} />}
                onClick={() => {
                  setDetailItem(null);
                  openEdit(detailItem);
                }}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                icon={<Trash2 size={14} />}
                onClick={() => {
                  setDetailItem(null);
                  setDeleteTarget(detailItem);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditItem(null);
        }}
        title={editItem ? "Edit Supplier" : "Add Supplier"}
        size="lg"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editItem ? "Save Changes" : "Add Supplier"}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Supplier Name *"
            value={form.name ?? ""}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Supplier name"
          />
          <Input
            label="Contact Person"
            value={form.contactPerson ?? ""}
            onChange={(e) =>
              setForm({ ...form, contactPerson: e.target.value })
            }
          />
          <Input
            label="Phone"
            value={form.phone ?? ""}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+234..."
          />
          <Input
            label="Email"
            value={form.email ?? ""}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <div className="col-span-full">
            <Input
              label="Address"
              value={form.address ?? ""}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Rating
            </label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setForm({ ...form, rating: i })}
                >
                  <Star
                    size={20}
                    className={
                      i <= (form.rating ?? 0)
                        ? "text-amber-400 fill-amber-400"
                        : "text-slate-200 fill-slate-200"
                    }
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="col-span-full">
            <Textarea
              label="Payment Terms"
              value={form.paymentTerms ?? ""}
              onChange={(e) =>
                setForm({ ...form, paymentTerms: e.target.value })
              }
              rows={2}
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Supplier"
        message={`Remove "${deleteTarget?.name}" from your supplier list? This cannot be undone.`}
      />
    </div>
  );
}
