import { useState } from "react";
import {
  Plus,
  Search,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Filter,
  Download,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Table";
import {
  formatCurrency,
  formatDateTime,
  downloadCSV,
} from "../../utils/helpers";
import {
  DateRangePicker,
  getDefaultRange,
} from "../../components/ui/DateRangePicker";
import type { DateRange } from "../../components/ui/DateRangePicker";
import { useDebounce } from "../../hooks/useDebounce";
import {
  useCashTransactions,
  useLocations,
  useCreateCashTransaction,
} from "../../hooks/useApi";
import type { CashTransaction, CashTransactionType } from "../../types";

const INFLOW_TYPES: CashTransactionType[] = [
  "sale",
  "deposit",
  "customer_receipt",
  "miscellaneous",
];
const OUTFLOW_TYPES: CashTransactionType[] = [
  "purchase",
  "expense",
  "salary",
  "logistics",
  "supplier_payment",
  "withdrawal",
];
const ALL_TYPES: CashTransactionType[] = [...INFLOW_TYPES, ...OUTFLOW_TYPES];

const TYPE_LABELS: Record<CashTransactionType, string> = {
  sale: "Sale",
  purchase: "Purchase",
  expense: "Expense",
  salary: "Salary",
  logistics: "Logistics",
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  miscellaneous: "Miscellaneous",
  customer_receipt: "Customer Receipt",
  supplier_payment: "Supplier Payment",
};

const isInflow = (type: CashTransactionType) => INFLOW_TYPES.includes(type);

const EMPTY = {
  type: "deposit" as CashTransactionType,
  amount: "",
  description: "",
  locationId: "",
  reference: "",
};

export default function CashManagement() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "inflow" | "outflow">(
    "all",
  );
  const [dateRange, setDateRange] = useState<DateRange>(getDefaultRange);
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const PAGE_SIZE = 12;

  const debouncedSearch = useDebounce(search, 400);

  const apiParams: Record<string, any> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    from_date: dateRange.from,
    to_date: dateRange.to,
  };

  const { data: transactions = [], isLoading } = useCashTransactions(apiParams);
  const { data: locations = [] } = useLocations();
  const createMut = useCreateCashTransaction();

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading transactions…
      </div>
    );

  const filtered = (transactions as CashTransaction[]).filter((t) => {
    const mt =
      typeFilter === "all" ||
      (typeFilter === "inflow" && isInflow(t.type)) ||
      (typeFilter === "outflow" && !isInflow(t.type));
    return mt;
  });
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totalIn = (transactions as CashTransaction[])
    .filter((t) => isInflow(t.type))
    .reduce((a, t) => a + t.amount, 0);
  const totalOut = (transactions as CashTransaction[])
    .filter((t) => !isInflow(t.type))
    .reduce((a, t) => a + t.amount, 0);

  const handleExport = () => {
    downloadCSV(
      "cash_transactions.csv",
      filtered.map((t) => ({
        Date: formatDateTime(t.createdAt),
        Type: TYPE_LABELS[t.type],
        Direction: isInflow(t.type) ? "Inflow" : "Outflow",
        Description: t.description,
        Location: t.location?.name ?? "",
        Reference: t.reference ?? "",
        Amount: t.amount,
        By: t.processedBy?.name ?? "",
      })),
    );
  };

  const handleSave = async () => {
    setSaving(true);
    await createMut.mutateAsync({
      type: form.type,
      amount: parseFloat(form.amount) || 0,
      description: form.description,
      locationId: form.locationId || undefined,
      reference: form.reference || undefined,
    });
    setSaving(false);
    setShowModal(false);
    setForm({ ...EMPTY });
  };

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Cash Management</h2>
          <p className="text-sm text-slate-500">
            Track cash inflows and outflows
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
        <Button icon={<Plus size={16} />} onClick={() => setShowModal(true)}>
          Add Transaction
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: "Cash In",
            value: totalIn,
            icon: TrendingUp,
            color: "emerald",
          },
          {
            label: "Cash Out",
            value: totalOut,
            icon: TrendingDown,
            color: "red",
          },
          {
            label: "Net Balance",
            value: totalIn - totalOut,
            icon: DollarSign,
            color: "indigo",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.color === "emerald" ? "bg-emerald-50" : s.color === "red" ? "bg-red-50" : "bg-indigo-50"}`}
            >
              <s.icon
                size={18}
                className={
                  s.color === "emerald"
                    ? "text-emerald-600"
                    : s.color === "red"
                      ? "text-red-600"
                      : "text-indigo-600"
                }
              />
            </div>
            <div>
              <p
                className={`text-lg font-bold ${s.color === "red" ? "text-red-600" : s.color === "emerald" ? "text-emerald-600" : "text-slate-900"}`}
              >
                {formatCurrency(s.value)}
              </p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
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
            placeholder="Search transactions..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 h-9 rounded-xl bg-white border border-slate-200 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <Filter size={15} className="text-slate-400" />
        {(["all", "inflow", "outflow"] as const).map((t) => (
          <button
            key={t}
            onClick={() => {
              setTypeFilter(t);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${typeFilter === t ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            {t}
          </button>
        ))}
        <div className="ml-auto">
          <DateRangePicker
            value={dateRange}
            onChange={(r) => {
              setDateRange(r);
              setPage(1);
            }}
          />
        </div>
      </div>

      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100">
                {[
                  "Date",
                  "Type",
                  "Description",
                  "Location",
                  "Reference",
                  "Amount",
                  "By",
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
                  className="border-b border-slate-50 hover:bg-slate-50"
                >
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {formatDateTime(t.createdAt)}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`px-2 py-1 rounded-lg text-xs font-semibold ${isInflow(t.type) ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                    >
                      {TYPE_LABELS[t.type]}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">
                    {t.description}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {t.location?.name ?? "—"}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-500">
                    {t.reference ?? "—"}
                  </td>
                  <td
                    className={`px-5 py-4 text-sm font-bold ${isInflow(t.type) ? "text-emerald-600" : "text-red-600"}`}
                  >
                    {isInflow(t.type) ? "+" : "-"}
                    {formatCurrency(t.amount)}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-600">
                    {t.processedBy?.name ?? "—"}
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
        onClose={() => setShowModal(false)}
        title="Add Cash Transaction"
        size="md"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Add Transaction
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Type *"
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as CashTransactionType })
            }
            options={ALL_TYPES.map((t) => ({
              value: t,
              label: TYPE_LABELS[t],
            }))}
          />
          <Input
            label="Amount (₦) *"
            type="number"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="0.00"
          />
          <Select
            label="Location"
            value={form.locationId}
            onChange={(e) => setForm({ ...form, locationId: e.target.value })}
            options={[
              { value: "", label: "Select location..." },
              ...(locations as any[]).map((l) => ({
                value: l.id,
                label: l.name,
              })),
            ]}
          />
          <Input
            label="Reference"
            value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })}
            placeholder="e.g. receipt #"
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
        </div>
      </Modal>
    </div>
  );
}
