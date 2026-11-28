import React from "react";
import { useState } from "react";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Users,
  Star,
  CreditCard,
  Phone,
  Mail,
  MapPin,
  Download,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { Input, Select } from "../../components/ui/Input";
import { Drawer } from "../../components/ui/Drawer";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Pagination } from "../../components/ui/Table";
import { formatCurrency, getInitials, downloadCSV } from "../../utils/helpers";
import {
  usePagedApiList,
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
} from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { useIndustry } from "../../hooks/useIndustry";
import { DateRangePicker } from "../../components/ui/DateRangePicker";
import { getDefaultRange } from "../../utils/dateRange";
import type { DateRange } from "../../components/ui/DateRangePicker";
import { usePermissions } from "../../hooks/usePermissions";
import type { Customer } from "../../types";

const EMPTY: Partial<Customer> = {
  name: "",
  email: "",
  phone: "",
  address: "",
  type: "retail",
  creditLimit: 0,
};

export default function Customers() {
  const industry = useIndustry();
  const { can } = usePermissions();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultRange);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<Customer | null>(null);
  const [detailItem, setDetailItem] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState<Partial<Customer>>({ ...EMPTY });
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const debouncedSearch = useDebounce(search, 400);

  const apiParams: Record<string, unknown> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(typeFilter !== "all" && { type: typeFilter }),
    from_date: dateRange.from,
    to_date: dateRange.to,
    page,
    per_page: pageSize,
  };

  const { data: customerPage, isLoading } = usePagedApiList<Customer>("/customers", "customers-page", apiParams);
  const customers = customerPage?.items ?? [];
  const createMut = useCreateCustomer();
  const updateMut = useUpdateCustomer();
  const deleteMut = useDeleteCustomer();

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading customers…
      </div>
    );

  const filtered = customers;

  function handleExport() {
    downloadCSV(
      `customers_${dateRange.from}_${dateRange.to}`,
      filtered.map((c) => ({
        Name: c.name,
        Type: c.type,
        Phone: c.phone ?? "",
        Email: c.email ?? "",
        Address: c.address ?? "",
        "Credit Limit": c.creditLimit ?? 0,
        Balance: c.balance ?? 0,
      })),
    );
  }

  const openAdd = () => {
    setEditItem(null);
    setForm({ ...EMPTY });
    setShowModal(true);
  };
  const openEdit = (c: Customer) => {
    setEditItem(c);
    setForm({ ...c });
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    if (editItem) {
      await updateMut.mutateAsync({ id: editItem.id, ...form });
      if (detailItem?.id === editItem.id)
        setDetailItem({ ...editItem, ...form } as Customer);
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

  const wholesaleCount = customerPage?.summary.wholesaleCount ?? filtered.filter((c) => c.type === "wholesale").length;
  const retailCount = customerPage?.summary.retailCount ?? filtered.length - wholesaleCount;

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{industry.customerLabel}</h2>
          <p className="text-sm text-slate-500">
            Manage your {industry.customerLabel.toLowerCase()} and their activity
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
            disabled={!can("customers", "add")}
          >
            Add Customer
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: "Total Customers",
            value: customerPage?.total ?? 0,
            icon: Users,
            color: "indigo",
          },
          {
            label: "Wholesale",
            value: wholesaleCount,
            icon: Star,
            color: "amber",
          },
          {
            label: "Retail",
            value: retailCount,
            icon: CreditCard,
            color: "emerald",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.color === "indigo" ? "bg-indigo-50" : s.color === "amber" ? "bg-amber-50" : "bg-emerald-50"}`}
            >
              <s.icon
                size={18}
                className={
                  s.color === "indigo"
                    ? "text-indigo-600"
                    : s.color === "amber"
                      ? "text-amber-600"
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

      <div className="flex gap-3 items-center flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search customers..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-3 h-9 rounded-xl bg-white border border-slate-200 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        {["all", "retail", "wholesale"].map((t) => (
          <button
            key={t}
            onClick={() => { setTypeFilter(t); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${typeFilter === t ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            {t}
          </button>
        ))}
        <DateRangePicker value={dateRange} onChange={(range) => { setDateRange(range); setPage(1); }} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((c) => (
          <Card
            key={c.id}
            className="group hover:shadow-md transition-all cursor-pointer"
            onClick={() => setDetailItem(c)}
          >
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                {getInitials(c.name)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-slate-900 truncate">{c.name}</p>
                  <Badge
                    variant={c.type === "wholesale" ? "warning" : "info"}
                    className="capitalize shrink-0 text-xs"
                  >
                    {c.type}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                  <Phone size={11} />
                  {c.phone ?? "—"}
                </p>
                {c.email && (
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                    <Mail size={11} />
                    {c.email}
                  </p>
                )}
                {(c.balance ?? 0) > 0 && (
                  <p className="text-xs text-red-500 font-medium mt-1">
                    Balance: {formatCurrency(c.balance ?? 0)}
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
                onClick={() => setDetailItem(c)}
              >
                View
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Edit2 size={13} />}
                className="flex-1"
                onClick={() => openEdit(c)}
                disabled={!can("customers", "edit")}
              >
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Trash2 size={13} />}
                className="flex-1 text-red-500 hover:text-red-600"
                onClick={() => setDeleteTarget(c)}
                disabled={!can("customers", "delete")}
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Pagination page={page} pageSize={pageSize} total={customerPage?.total ?? 0} onChange={setPage} />

      <Drawer
        isOpen={!!detailItem}
        onClose={() => setDetailItem(null)}
        title={detailItem?.name ?? ""}
        subtitle={`${detailItem?.type ?? ""} customer`}
        width="sm"
      >
        {detailItem && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 p-4 bg-indigo-50 rounded-xl">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl">
                {getInitials(detailItem.name)}
              </div>
              <div>
                <p className="font-bold text-slate-900">{detailItem.name}</p>
                <Badge
                  variant={detailItem.type === "wholesale" ? "warning" : "info"}
                  className="capitalize text-xs mt-1"
                >
                  {detailItem.type}
                </Badge>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {(
                [
                  [<Phone size={14} />, "Phone", detailItem.phone ?? "—"],
                  [<Mail size={14} />, "Email", detailItem.email ?? "—"],
                  [<MapPin size={14} />, "Address", detailItem.address ?? "—"],
                  [
                    <CreditCard size={14} />,
                    "Credit Limit",
                    formatCurrency(detailItem.creditLimit ?? 0),
                  ],
                  [
                    <CreditCard size={14} />,
                    "Balance",
                    formatCurrency(detailItem.balance ?? 0),
                  ],
                  [
                    <Star size={14} />,
                    "Total Purchases",
                    formatCurrency(detailItem.totalPurchases ?? 0),
                  ],
                ] as [React.ReactNode, string, string][]
              ).map(([icon, label, val]) => (
                <div
                  key={label}
                  className="flex items-start gap-2 bg-slate-50 rounded-xl p-3"
                >
                  <span className="text-slate-400 mt-0.5">{icon}</span>
                  <div>
                    <p className="text-xs text-slate-400">{label}</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {val}
                    </p>
                  </div>
                </div>
              ))}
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
        title={editItem ? "Edit Customer" : "Add Customer"}
        size="md"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editItem ? "Save Changes" : "Add Customer"}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Full Name *"
            value={form.name ?? ""}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Customer name"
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
            placeholder="email@example.com"
          />
          <Select
            label="Type"
            value={form.type ?? "retail"}
            onChange={(e) =>
              setForm({
                ...form,
                type: e.target.value as "retail" | "wholesale",
              })
            }
            options={[
              { value: "retail", label: "Retail" },
              { value: "wholesale", label: "Wholesale" },
            ]}
          />
          <div className="col-span-full">
            <Input
              label="Address"
              value={form.address ?? ""}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <Input
            label="Credit Limit (₦)"
            type="number"
            value={String(form.creditLimit ?? 0)}
            onChange={(e) =>
              setForm({ ...form, creditLimit: parseFloat(e.target.value) || 0 })
            }
          />
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Customer"
        message={`Remove "${deleteTarget?.name}" from your customer list? This cannot be undone.`}
      />
    </div>
  );
}
