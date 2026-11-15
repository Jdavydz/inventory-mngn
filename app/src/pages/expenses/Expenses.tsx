import { useState } from "react";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Filter,
  TrendingDown,
  Download,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Input, Textarea } from "../../components/ui/Input";
import { Combobox } from "../../components/ui/Combobox";
import { Pagination } from "../../components/ui/Table";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { formatCurrency, formatDate, downloadCSV } from "../../utils/helpers";
import {
  useExpenses,
  useLocations,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
} from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { usePermissions } from "../../hooks/usePermissions";
import type { Expense, ExpenseCategory } from "../../types";

const CATEGORIES: ExpenseCategory[] = [
  "salaries",
  "logistics",
  "utilities",
  "rent",
  "maintenance",
  "marketing",
  "miscellaneous",
];

const EMPTY = {
  category: "miscellaneous" as ExpenseCategory,
  amount: "",
  description: "",
  locationId: "",
  date: new Date().toISOString().slice(0, 10),
  receipt: "",
};

export default function Expenses() {
  const { can } = usePermissions();
  const { data: locations = [] } = useLocations();
  const createMut = useCreateExpense();
  const updateMut = useUpdateExpense();
  const deleteMut = useDeleteExpense();
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({ ...EMPTY });
  const PAGE_SIZE = 10;

  const debouncedSearch = useDebounce(search, 400);

  const apiParams: Record<string, any> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(catFilter !== "all" && { category: catFilter }),
  };

  const { data: expenses = [], isLoading } = useExpenses(apiParams);

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading expenses…
      </div>
    );

  const filtered = expenses as Expense[];
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function handleExport() {
    downloadCSV(
      "expenses",
      filtered.map((e) => ({
        Date: e.date,
        Category: e.category,
        Description: e.description,
        Location: (e as any).location?.name ?? e.locationId,
        Amount: e.amount,
      })),
    );
  }

  const openAdd = () => {
    setEditItem(null);
    setForm({ ...EMPTY });
    setShowModal(true);
  };
  const openEdit = (e: Expense) => {
    setEditItem(e);
    setForm({
      category: e.category,
      amount: String(e.amount),
      description: e.description,
      locationId: e.locationId,
      date: e.date.slice(0, 10),
      receipt: e.receipt ?? "",
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      category: form.category,
      amount: parseFloat(form.amount) || 0,
      description: form.description,
      date: form.date,
      locationId: form.locationId,
      receipt: form.receipt || undefined,
    };
    if (editItem) {
      await updateMut.mutateAsync({ id: editItem.id, ...payload });
    } else {
      await createMut.mutateAsync(payload);
    }
    setSaving(false);
    setShowModal(false);
    setEditItem(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await deleteMut.mutateAsync(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);
  };

  const totalAmount = filtered.reduce((a, e) => a + e.amount, 0);

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Expenses</h2>
          <p className="text-sm text-slate-500">
            Track and manage business expenses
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
            disabled={!can("expenses", "add")}
          >
            Add Expense
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
            <TrendingDown size={18} className="text-red-600" />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900">
              {formatCurrency(totalAmount)}
            </p>
            <p className="text-xs text-slate-500">Total (filtered)</p>
          </div>
        </div>
        {CATEGORIES.slice(0, 3).map((cat) => (
          <div
            key={cat}
            className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm"
          >
            <p className="text-sm font-bold text-slate-900">
              {formatCurrency(
                expenses
                  .filter((e: any) => e.category === cat)
                  .reduce((a: any, e: any) => a + e.amount, 0),
              )}
            </p>
            <p className="text-xs text-slate-500 capitalize">{cat}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-3 items-center flex-wrap">
        <div className="relative max-w-xs">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search expenses..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 h-9 rounded-xl bg-white border border-slate-200 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <Filter size={15} className="text-slate-400" />
        {["all", ...CATEGORIES].map((c) => (
          <button
            key={c}
            onClick={() => {
              setCatFilter(c);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${catFilter === c ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            {c}
          </button>
        ))}
      </div>

      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100">
                {[
                  "Date",
                  "Category",
                  "Description",
                  "Location",
                  "Amount",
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
              {paginated.map((e) => (
                <tr
                  key={e.id}
                  className="border-b border-slate-50 hover:bg-slate-50"
                >
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {formatDate(e.date)}
                  </td>
                  <td className="px-5 py-4">
                    <span className="capitalize px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
                      {e.category}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">
                    {e.description}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {e.location?.name ?? "—"}
                  </td>
                  <td className="px-5 py-4 text-sm font-bold text-red-600">
                    {formatCurrency(e.amount)}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEdit(e)}
                        disabled={!can("expenses", "edit")}
                        className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(e)}
                        disabled={!can("expenses", "delete")}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Trash2 size={14} />
                      </button>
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

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditItem(null);
        }}
        title={editItem ? "Edit Expense" : "Add Expense"}
        size="md"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editItem ? "Save" : "Add Expense"}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Combobox
            label="Category *"
            value={form.category}
            onChange={(v) =>
              setForm({ ...form, category: v as ExpenseCategory })
            }
            options={CATEGORIES.map((c) => ({
              value: c,
              label: c.charAt(0).toUpperCase() + c.slice(1),
            }))}
            allowClear={false}
          />
          <Input
            label="Amount (₦) *"
            type="number"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="0.00"
          />
          <Input
            label="Date *"
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <Combobox
            label="Location"
            value={form.locationId}
            onChange={(v) => setForm({ ...form, locationId: v })}
            options={(locations as any[]).map((l) => ({
              value: l.id,
              label: l.name,
            }))}
            placeholder="Search location…"
          />
          <div className="col-span-full">
            <Textarea
              label="Description *"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              rows={2}
            />
          </div>
          <div className="col-span-full">
            <Input
              label="Receipt URL"
              value={form.receipt}
              onChange={(e) => setForm({ ...form, receipt: e.target.value })}
              placeholder="https://..."
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Expense"
        message={`Delete this ${deleteTarget?.category} expense of ${formatCurrency(deleteTarget?.amount ?? 0)}?`}
      />
    </div>
  );
}
