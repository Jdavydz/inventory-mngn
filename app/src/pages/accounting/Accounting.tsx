import { getApiErrorDetails } from "../../utils/apiErrors";
import { useState } from "react";
import {
  ArrowDownUp,
  BookOpen,
  Edit2,
  Landmark,
  Plus,
  Receipt,
  Scale,
  Send,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { Card, StatCard } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Pagination } from "../../components/ui/Table";
import { useToast } from "../../hooks/useToast";
import { DateRangePicker } from "../../components/ui/DateRangePicker";
import { getDefaultRange } from "../../utils/dateRange";
import {
  useAccounts,
  useAccountingOverview,
  useCreateCustomerReceipt,
  useCreateAccount,
  useCreateJournalEntry,
  useCreateSupplierPayment,
  useLocations,
  useCustomers,
  useSuppliers,
  useUpdateAccount,
  useUpdateJournalEntry,
  useDeleteCustomerReceipt,
  useDeleteSupplierPayment,
  useAccountingPeriods,
  usePendingApprovals,
  useApproveDocument,
  useClosePeriod,
  useReopenPeriod,
  useLockPeriod,
  useUnlockPeriod,
  usePagedApiList,
} from "../../hooks/useApi";
import { usePermissions } from "../../hooks/usePermissions";
import AccountingNotes from "./AccountingNotes";
import { formatCurrency, formatDate } from "../../utils/helpers";
import type {
  Account,
  AccountType,
  AccountingOverview,
  CustomerReceipt,
  JournalEntry,
  JournalEntryLine,
  Location,
  PaymentMethod,
  Supplier,
  SupplierPayment,
  Customer,
} from "../../types";

type TabKey = "overview" | "accounts" | "journal" | "settlements" | "controls" | "notes";

type SettlementPaymentMethod = Exclude<PaymentMethod, "credit">;

const ACCOUNT_TYPE_OPTIONS: { value: AccountType; label: string }[] = [
  { value: "asset", label: "Asset" },
  { value: "liability", label: "Liability" },
  { value: "equity", label: "Equity" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
];

const ENTRY_SOURCE_LABELS: Record<string, string> = {
  manual: "Manual",
  sale: "Sale",
  purchase: "Purchase",
  expense: "Expense",
  cash_transaction: "Cash",
};

const emptyAccountForm = {
  code: "",
  name: "",
  type: "asset" as AccountType,
  category: "",
  parentId: "",
  description: "",
  isActive: true,
};

const createEmptyLine = (): {
  accountId: string;
  locationId: string;
  description: string;
  debit: string;
  credit: string;
} => ({
  accountId: "",
  locationId: "",
  description: "",
  debit: "",
  credit: "",
});

const emptyEntryForm = {
  entryDate: new Date().toISOString().slice(0, 10),
  reference: "",
  description: "",
  lines: [createEmptyLine(), createEmptyLine()],
};

const emptyReceiptForm = {
  customerId: "",
  locationId: "",
  receiptDate: new Date().toISOString().slice(0, 10),
  paymentMethod: "cash" as SettlementPaymentMethod,
  amount: "",
  reference: "",
  notes: "",
};

const emptySupplierPaymentForm = {
  supplierId: "",
  locationId: "",
  paymentDate: new Date().toISOString().slice(0, 10),
  paymentMethod: "cash" as SettlementPaymentMethod,
  amount: "",
  reference: "",
  notes: "",
};

function getRequestErrorMessage(error: unknown, fallback: string): string {
  const message =
    (
      error as {
        response?: {
          data?: {
            message?: string;
            errors?: Record<string, string[]>;
          };
        };
      }
    )?.response?.data?.message ?? fallback;

  return message;
}

function getRequestFieldErrors(error: unknown): Record<string, string> {
  const errors = (
    error as {
      response?: {
        data?: {
          errors?: Record<string, string[]>;
        };
      };
    }
  )?.response?.data?.errors;

  if (!errors) return {};

  return Object.fromEntries(
    Object.entries(errors)
      .filter(([, value]) => Array.isArray(value) && value.length > 0)
      .map(([key, value]) => [key, value[0]]),
  );
}

function SectionTable({
  title,
  rows,
  total,
}: {
  title: string;
  rows: Array<{ code?: string; name: string; amount: number }>;
  total?: number;
}) {
  return (
    <Card className="h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {typeof total === "number" && (
          <span className="text-xs font-medium text-slate-500">
            {formatCurrency(total)}
          </span>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-100">
              <th className="pb-2 font-medium">Account</th>
              <th className="pb-2 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={2} className="py-4 text-center text-slate-400">
                  No records in range
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={`${row.code ?? row.name}-${row.amount}`}
                  className="border-b border-slate-50 last:border-b-0"
                >
                  <td className="py-3 text-slate-700">
                    <div className="font-medium">{row.name}</div>
                    {row.code && (
                      <div className="text-xs text-slate-400">{row.code}</div>
                    )}
                  </td>
                  <td className="py-3 text-right font-medium text-slate-900">
                    {formatCurrency(row.amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function Accounting() {
  const { can } = usePermissions();
  const toast = useToast();
  const { data: periods = [] } = useAccountingPeriods();
  const { data: pendingApprovals = [] } = usePendingApprovals();
  const approveDocument = useApproveDocument();
  const closePeriod = useClosePeriod();
  const reopenPeriod = useReopenPeriod();
  const lockPeriod = useLockPeriod();
  const unlockPeriod = useUnlockPeriod();
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [journalPage, setJournalPage] = useState(1);
  const [receiptPage, setReceiptPage] = useState(1);
  const [paymentPage, setPaymentPage] = useState(1);
  const PAGE_SIZE = 10;
  const [dateRange, setDateRange] = useState(getDefaultRange);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showSupplierPaymentModal, setShowSupplierPaymentModal] =
    useState(false);
  const [deleteReceiptTarget, setDeleteReceiptTarget] =
    useState<CustomerReceipt | null>(null);
  const [deletePaymentTarget, setDeletePaymentTarget] =
    useState<SupplierPayment | null>(null);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [accountForm, setAccountForm] = useState({ ...emptyAccountForm });
  const [entryForm, setEntryForm] = useState({ ...emptyEntryForm });
  const [receiptForm, setReceiptForm] = useState({ ...emptyReceiptForm });
  const [supplierPaymentForm, setSupplierPaymentForm] = useState({
    ...emptySupplierPaymentForm,
  });
  const [accountError, setAccountError] = useState("");
  const [accountFieldErrors, setAccountFieldErrors] = useState<
    Record<string, string>
  >({});

  const params = {
    from_date: dateRange.from,
    to_date: dateRange.to,
  };

  const { data: accounts = [] } = useAccounts();
  const { data: locations = [] } = useLocations();
  const { data: customers = [] } = useCustomers();
  const { data: suppliers = [] } = useSuppliers();
  const journalParams = { ...params, page: journalPage, per_page: PAGE_SIZE };
  const receiptParams = { ...params, page: receiptPage, per_page: PAGE_SIZE };
  const paymentParams = { ...params, page: paymentPage, per_page: PAGE_SIZE };
  const journalPageData = usePagedApiList<JournalEntry>("/accounting/journal-entries", "journal-entries-page", journalParams);
  const receiptPageData = usePagedApiList<CustomerReceipt>("/accounting/customer-receipts", "customer-receipts-page", receiptParams);
  const paymentPageData = usePagedApiList<SupplierPayment>("/accounting/supplier-payments", "supplier-payments-page", paymentParams);
  const journalEntries = journalPageData.data?.items ?? [];
  const customerReceipts = receiptPageData.data?.items ?? [];
  const supplierPayments = paymentPageData.data?.items ?? [];
  const { data: overview } = useAccountingOverview(params);
  const createAccountMut = useCreateAccount();
  const updateAccountMut = useUpdateAccount();
  const createJournalMut = useCreateJournalEntry();
  const updateJournalMut = useUpdateJournalEntry();
  const createCustomerReceiptMut = useCreateCustomerReceipt();
  const createSupplierPaymentMut = useCreateSupplierPayment();
  const deleteCustomerReceiptMut = useDeleteCustomerReceipt();
  const deleteSupplierPaymentMut = useDeleteSupplierPayment();

  const accountOptions = (accounts as Account[]).map((account) => ({
    value: account.id,
    label: `${account.code} · ${account.name}`,
  }));

  const locationOptions = (locations as Location[]).map((location) => ({
    value: String(location.id),
    label: location.name,
  }));
  const customerOptions = (customers as Customer[]).map((customer) => ({
    value: String(customer.id),
    label: `${customer.name} · ${formatCurrency(customer.balance)}`,
  }));
  const supplierOptions = (suppliers as Supplier[]).map((supplier) => ({
    value: String(supplier.id),
    label: `${supplier.name} · ${formatCurrency(supplier.balance)}`,
  }));

  const reportData = (overview ?? {
    trialBalance: { accounts: [], totals: { debits: 0, credits: 0 } },
    profitAndLoss: {
      income: [],
      expenses: [],
      totals: { income: 0, expenses: 0, netProfit: 0 },
    },
    incomeStatement: {
      income: [],
      expenses: [],
      totals: { income: 0, expenses: 0, netProfit: 0 },
    },
    statementOfFinancialPosition: {
      assets: [],
      liabilities: [],
      equity: [],
      totals: { assets: 0, liabilities: 0, equity: 0 },
    },
    cashFlow: { items: [], totals: { inflow: 0, outflow: 0, netChange: 0 } },
    tax: { outputTax: 0, inputTax: 0, netTaxPayable: 0 },
    debtors: { items: [] },
    creditors: { items: [] },
  }) as AccountingOverview;

  const openNewAccount = () => {
    setEditingAccount(null);
    setAccountForm({ ...emptyAccountForm });
    setAccountError("");
    setAccountFieldErrors({});
    setShowAccountModal(true);
  };

  const openEditAccount = (account: Account) => {
    setEditingAccount(account);
    setAccountForm({
      code: account.code,
      name: account.name,
      type: account.type,
      category: account.category ?? "",
      parentId: account.parentId ? String(account.parentId) : "",
      description: account.description ?? "",
      isActive: account.isActive,
    });
    setAccountError("");
    setAccountFieldErrors({});
    setShowAccountModal(true);
  };

  const openNewEntry = () => {
    setEditingEntry(null);
    setEntryForm({
      ...emptyEntryForm,
      lines: [createEmptyLine(), createEmptyLine()],
    });
    setShowEntryModal(true);
  };

  const openCustomerReceipt = () => {
    setReceiptForm({
      ...emptyReceiptForm,
      locationId: locationOptions[0]?.value ?? "",
    });
    setShowReceiptModal(true);
  };

  const openSupplierPayment = () => {
    setSupplierPaymentForm({
      ...emptySupplierPaymentForm,
      locationId: locationOptions[0]?.value ?? "",
    });
    setShowSupplierPaymentModal(true);
  };

  const openEditEntry = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setEntryForm({
      entryDate: entry.entryDate,
      reference: entry.reference ?? "",
      description: entry.description,
      lines: entry.lines.map((line: JournalEntryLine) => ({
        accountId: String(line.accountId),
        locationId: line.locationId ? String(line.locationId) : "",
        description: line.description ?? "",
        debit: line.debit ? String(line.debit) : "",
        credit: line.credit ? String(line.credit) : "",
      })),
    });
    setShowEntryModal(true);
  };

  const handleDeleteCustomerReceipt = (receipt: CustomerReceipt) => {
    setDeleteReceiptTarget(receipt);
  };

  const confirmDeleteCustomerReceipt = () => {
    if (!deleteReceiptTarget) return;
    deleteCustomerReceiptMut.mutate(deleteReceiptTarget.id, {
      onSuccess: () => setDeleteReceiptTarget(null),
      onError: (error) => {
        const msg =
          getApiErrorDetails(error).message ??
          error?.message ??
          "Failed to delete receipt";
        toast.error(msg);
        setDeleteReceiptTarget(null);
      },
    });
  };

  const handleDeleteSupplierPayment = (payment: SupplierPayment) => {
    setDeletePaymentTarget(payment);
  };

  const confirmDeleteSupplierPayment = () => {
    if (!deletePaymentTarget) return;
    deleteSupplierPaymentMut.mutate(deletePaymentTarget.id, {
      onSuccess: () => setDeletePaymentTarget(null),
      onError: (error) => {
        const msg =
          getApiErrorDetails(error).message ??
          error?.message ??
          "Failed to delete payment";
        toast.error(msg);
        setDeletePaymentTarget(null);
      },
    });
  };

  const handleSaveAccount = async () => {
    const code = accountForm.code.trim();
    const name = accountForm.name.trim();
    const fieldErrors: Record<string, string> = {};

    if (!code) fieldErrors.code = "Account code is required.";
    if (!name) fieldErrors.name = "Account name is required.";

    const duplicateCode = (accounts as Account[]).some(
      (account) =>
        account.code.trim().toLowerCase() === code.toLowerCase() &&
        account.id !== editingAccount?.id,
    );

    if (duplicateCode) {
      fieldErrors.code = "An account with this code already exists.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      setAccountFieldErrors(fieldErrors);
      setAccountError("Please fix the highlighted fields.");
      return;
    }

    setAccountError("");
    setAccountFieldErrors({});

    const payload = {
      code,
      name,
      type: accountForm.type,
      category: accountForm.category.trim() || undefined,
      parentId: accountForm.parentId || undefined,
      description: accountForm.description.trim() || undefined,
      isActive: accountForm.isActive,
    };

    try {
      if (editingAccount) {
        await updateAccountMut.mutateAsync({
          id: editingAccount.id,
          ...payload,
        });
      } else {
        await createAccountMut.mutateAsync(payload);
      }

      setShowAccountModal(false);
      setEditingAccount(null);
      setAccountForm({ ...emptyAccountForm });
    } catch (error) {
      const requestFieldErrors = getRequestFieldErrors(error);
      setAccountFieldErrors(requestFieldErrors);
      setAccountError(getRequestErrorMessage(error, "Failed to save account."));
    }
  };

  const handleSaveEntry = async () => {
    const payload = {
      entryDate: entryForm.entryDate,
      reference: entryForm.reference || undefined,
      description: entryForm.description,
      lines: entryForm.lines
        .filter((line) => line.accountId)
        .map((line) => ({
          accountId: line.accountId,
          locationId: line.locationId || undefined,
          description: line.description || undefined,
          debit: Number(line.debit || 0),
          credit: Number(line.credit || 0),
        })),
    };

    if (editingEntry) {
      await updateJournalMut.mutateAsync({ id: editingEntry.id, ...payload });
    } else {
      await createJournalMut.mutateAsync(payload);
    }

    setShowEntryModal(false);
  };

  const handleSaveReceipt = async () => {
    await createCustomerReceiptMut.mutateAsync({
      customerId: receiptForm.customerId,
      locationId: receiptForm.locationId,
      receiptDate: receiptForm.receiptDate,
      paymentMethod: receiptForm.paymentMethod,
      amount: Number(receiptForm.amount || 0),
      reference: receiptForm.reference || undefined,
      notes: receiptForm.notes || undefined,
    });

    setShowReceiptModal(false);
    setReceiptForm({ ...emptyReceiptForm });
  };

  const handleSaveSupplierPayment = async () => {
    await createSupplierPaymentMut.mutateAsync({
      supplierId: supplierPaymentForm.supplierId,
      locationId: supplierPaymentForm.locationId,
      paymentDate: supplierPaymentForm.paymentDate,
      paymentMethod: supplierPaymentForm.paymentMethod,
      amount: Number(supplierPaymentForm.amount || 0),
      reference: supplierPaymentForm.reference || undefined,
      notes: supplierPaymentForm.notes || undefined,
    });

    setShowSupplierPaymentModal(false);
    setSupplierPaymentForm({ ...emptySupplierPaymentForm });
  };

  const lineTotals = entryForm.lines.reduce(
    (totals, line) => ({
      debit: totals.debit + Number(line.debit || 0),
      credit: totals.credit + Number(line.credit || 0),
    }),
    { debit: 0, credit: 0 },
  );

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Accounting</h2>
          <p className="text-sm text-slate-500">
            Manage the chart of accounts, journal entries, and financial
            reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker value={dateRange} onChange={(range) => {
            setDateRange(range);
            setJournalPage(1);
            setReceiptPage(1);
            setPaymentPage(1);
          }} />
          <Button
            variant="outline"
            icon={<Wallet size={16} />}
            onClick={openCustomerReceipt}
          >
            Customer Receipt
          </Button>
          <Button
            variant="outline"
            icon={<Send size={16} />}
            onClick={openSupplierPayment}
          >
            Supplier Payment
          </Button>
          <Button
            variant="outline"
            icon={<Plus size={16} />}
            onClick={openNewAccount}
          >
            Account
          </Button>
          <Button icon={<BookOpen size={16} />} onClick={openNewEntry}>
            Journal Entry
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Net Profit"
          value={formatCurrency(reportData.profitAndLoss.totals.netProfit)}
          subtitle="Profit & Loss"
          icon={<Landmark size={18} className="text-indigo-600" />}
        />
        <StatCard
          title="Total Assets"
          value={formatCurrency(
            reportData.statementOfFinancialPosition.totals.assets,
          )}
          subtitle="Statement of financial position"
          icon={<Scale size={18} className="text-emerald-600" />}
          iconBg="bg-emerald-50"
        />
        <StatCard
          title="Debtors"
          value={reportData.debtors.items.length}
          subtitle={formatCurrency(
            reportData.debtors.items.reduce(
              (sum, item) => sum + item.balance,
              0,
            ),
          )}
          icon={<Users size={18} className="text-amber-600" />}
          iconBg="bg-amber-50"
        />
        <StatCard
          title="Tax Payable"
          value={formatCurrency(reportData.tax.netTaxPayable)}
          subtitle="Tax report"
          icon={<Receipt size={18} className="text-rose-600" />}
          iconBg="bg-rose-50"
        />
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl bg-white border border-slate-100 p-2 shadow-sm">
        {[
          { key: "overview", label: "Reports" },
          { key: "accounts", label: "Chart of Accounts" },
          { key: "journal", label: "Journal Entries" },
          { key: "settlements", label: "Settlements" },
          { key: "controls", label: "Controls & Approvals" },
          { key: "notes", label: "Credit & Debit Notes" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as TabKey)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="grid gap-5">
          <div className="grid gap-5 xl:grid-cols-2">
            <SectionTable
              title="Profit & Loss"
              rows={reportData.profitAndLoss.income
                .concat(reportData.profitAndLoss.expenses)
                .map((row) => ({
                  code: row.code,
                  name: row.name,
                  amount: row.amount,
                }))}
              total={reportData.profitAndLoss.totals.netProfit}
            />
            <SectionTable
              title="Income Statement"
              rows={reportData.incomeStatement.income
                .concat(reportData.incomeStatement.expenses)
                .map((row) => ({
                  code: row.code,
                  name: row.name,
                  amount: row.amount,
                }))}
              total={reportData.incomeStatement.totals.netProfit}
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <SectionTable
              title="Assets"
              rows={reportData.statementOfFinancialPosition.assets.map(
                (row) => ({
                  code: row.code,
                  name: row.name,
                  amount: row.amount,
                }),
              )}
              total={reportData.statementOfFinancialPosition.totals.assets}
            />
            <SectionTable
              title="Liabilities"
              rows={reportData.statementOfFinancialPosition.liabilities.map(
                (row) => ({
                  code: row.code,
                  name: row.name,
                  amount: row.amount,
                }),
              )}
              total={reportData.statementOfFinancialPosition.totals.liabilities}
            />
            <SectionTable
              title="Equity"
              rows={reportData.statementOfFinancialPosition.equity.map(
                (row) => ({
                  code: row.code,
                  name: row.name,
                  amount: row.amount,
                }),
              )}
              total={reportData.statementOfFinancialPosition.totals.equity}
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Trial Balance
                </h3>
                <span className="text-xs text-slate-500">
                  Debits {formatCurrency(reportData.trialBalance.totals.debits)}{" "}
                  · Credits{" "}
                  {formatCurrency(reportData.trialBalance.totals.credits)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-slate-500">
                      <th className="pb-2 font-medium">Account</th>
                      <th className="pb-2 font-medium text-right">Debit</th>
                      <th className="pb-2 font-medium text-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.trialBalance.accounts
                      .slice(0, 10)
                      .map((row) => (
                        <tr
                          key={row.accountId}
                          className="border-b border-slate-50 last:border-b-0"
                        >
                          <td className="py-3">
                            <div className="font-medium text-slate-900">
                              {row.name}
                            </div>
                            <div className="text-xs text-slate-400">
                              {row.code}
                            </div>
                          </td>
                          <td className="py-3 text-right text-slate-700">
                            {formatCurrency(row.totalDebit)}
                          </td>
                          <td className="py-3 text-right text-slate-700">
                            {formatCurrency(row.totalCredit)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Cash Flow & Tax
                </h3>
                <span className="text-xs text-slate-500">
                  Net change{" "}
                  {formatCurrency(reportData.cashFlow.totals.netChange)}
                </span>
              </div>
              <div className="space-y-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Cash Inflow</span>
                    <span className="font-semibold text-emerald-600">
                      {formatCurrency(reportData.cashFlow.totals.inflow)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-slate-500">Cash Outflow</span>
                    <span className="font-semibold text-rose-600">
                      {formatCurrency(reportData.cashFlow.totals.outflow)}
                    </span>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-xl border border-slate-100 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      Output Tax
                    </p>
                    <p className="mt-2 text-lg font-semibold text-slate-900">
                      {formatCurrency(reportData.tax.outputTax)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      Input Tax
                    </p>
                    <p className="mt-2 text-lg font-semibold text-slate-900">
                      {formatCurrency(reportData.tax.inputTax)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      Net Tax
                    </p>
                    <p className="mt-2 text-lg font-semibold text-slate-900">
                      {formatCurrency(reportData.tax.netTaxPayable)}
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <SectionTable
              title="Debtors List"
              rows={reportData.debtors.items.map((item) => ({
                name: item.name,
                amount: item.balance,
              }))}
              total={reportData.debtors.items.reduce(
                (sum, item) => sum + item.balance,
                0,
              )}
            />
            <SectionTable
              title="Creditors List"
              rows={reportData.creditors.items.map((item) => ({
                name: item.name,
                amount: item.balance,
              }))}
              total={reportData.creditors.items.reduce(
                (sum, item) => sum + item.balance,
                0,
              )}
            />
          </div>
        </div>
      )}

      {activeTab === "controls" && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">Pending approvals</h3>
                <p className="text-sm text-slate-500">Review documents awaiting posting.</p>
              </div>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">{pendingApprovals.length} pending</span>
            </div>
            {pendingApprovals.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Nothing is waiting for approval.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingApprovals.map((approval: { id: number; document_type: string; document_id: number; submitted_by?: { name?: string }; submitted_at?: string }) => (
                  <div key={approval.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{approval.document_type.replaceAll("_", " ")} #{approval.document_id}</p>
                      <p className="text-xs text-slate-500">Submitted by {approval.submitted_by?.name ?? "User"} · {approval.submitted_at ? formatDate(approval.submitted_at) : ""}</p>
                    </div>
                    <Button size="sm" onClick={() => approveDocument.mutate(approval.id)}>Approve</Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <div className="mb-4">
              <h3 className="font-semibold text-slate-900">Accounting periods</h3>
              <p className="text-sm text-slate-500">Close and lock periods to prevent backdated changes.</p>
            </div>
            {periods.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No accounting periods have been created.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {periods.map((period) => (
                  <div key={period.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{period.name}</p>
                      <p className="text-xs text-slate-500">{formatDate(period.startDate)} – {formatDate(period.endDate)} · {period.status}</p>
                    </div>
                    <div className="flex gap-2">
                      {period.status === "open" ? <Button size="sm" variant="outline" onClick={() => closePeriod.mutate(period.id)}>Close</Button> : null}
                      {period.status === "closed" ? <Button size="sm" variant="outline" onClick={() => reopenPeriod.mutate(period.id)}>Reopen</Button> : null}
                      {period.status === "closed" ? <Button size="sm" onClick={() => lockPeriod.mutate(period.id)}>Lock</Button> : null}
                      {period.status === "locked" ? <Button size="sm" variant="outline" onClick={() => unlockPeriod.mutate(period.id)}>Unlock</Button> : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === "notes" && <AccountingNotes />}

      {activeTab === "accounts" && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Chart of Accounts
              </h3>
              <p className="text-xs text-slate-500">
                Default system accounts are locked in behavior but can still be
                reviewed.
              </p>
            </div>
            <Button icon={<Plus size={16} />} onClick={openNewAccount}>
              Add Account
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-slate-500">
                  <th className="pb-2 font-medium">Code</th>
                  <th className="pb-2 font-medium">Name</th>
                  <th className="pb-2 font-medium">Type</th>
                  <th className="pb-2 font-medium">Category</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {(accounts as Account[]).map((account) => (
                  <tr
                    key={account.id}
                    className="border-b border-slate-50 last:border-b-0"
                  >
                    <td className="py-3 font-medium text-slate-900">
                      {account.code}
                    </td>
                    <td className="py-3 text-slate-700">
                      <div>{account.name}</div>
                      {account.description && (
                        <div className="text-xs text-slate-400">
                          {account.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3 capitalize text-slate-600">
                      {account.type}
                    </td>
                    <td className="py-3 text-slate-600">
                      {account.category ?? "-"}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                          account.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {account.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Edit2 size={15} />}
                        onClick={() => openEditAccount(account)}
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === "journal" && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Journal Entries
              </h3>
              <p className="text-xs text-slate-500">
                Manual journals sit alongside automatically posted sales,
                purchases, expenses, and cash entries.
              </p>
            </div>
            <Button icon={<Plus size={16} />} onClick={openNewEntry}>
              New Entry
            </Button>
          </div>
          <div className="grid gap-4">
            {journalEntries.map((entry) => {
              const totalDebit = entry.lines.reduce(
                (sum, line) => sum + Number(line.debit),
                0,
              );
              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-slate-100 p-4 shadow-sm"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {entry.entryNumber}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                          {ENTRY_SOURCE_LABELS[entry.sourceType ?? "manual"] ??
                            entry.sourceType ??
                            "Manual"}
                        </span>
                        {entry.reference && (
                          <span className="text-xs text-slate-400">
                            Ref {entry.reference}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {entry.description}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {formatDate(entry.entryDate)}
                        {entry.createdBy?.name
                          ? ` · ${entry.createdBy.name}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="rounded-xl bg-slate-50 px-3 py-2 text-right">
                        <div className="text-xs text-slate-500">Amount</div>
                        <div className="text-sm font-semibold text-slate-900">
                          {formatCurrency(totalDebit)}
                        </div>
                      </div>
                      {entry.sourceType === "manual" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Edit2 size={15} />}
                          onClick={() => openEditEntry(entry)}
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 text-left text-slate-500">
                          <th className="pb-2 font-medium">Account</th>
                          <th className="pb-2 font-medium">Description</th>
                          <th className="pb-2 font-medium text-right">Debit</th>
                          <th className="pb-2 font-medium text-right">
                            Credit
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {entry.lines.map((line, index) => (
                          <tr
                            key={`${entry.id}-${index}`}
                            className="border-b border-slate-50 last:border-b-0"
                          >
                            <td className="py-2 text-slate-700">
                              {line.account?.code} · {line.account?.name}
                            </td>
                            <td className="py-2 text-slate-500">
                              {line.description ?? "-"}
                            </td>
                            <td className="py-2 text-right text-slate-700">
                              {line.debit ? formatCurrency(line.debit) : "-"}
                            </td>
                            <td className="py-2 text-right text-slate-700">
                              {line.credit ? formatCurrency(line.credit) : "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 border-t border-slate-100 pt-3">
            <Pagination page={journalPage} pageSize={PAGE_SIZE} total={journalPageData.data?.total ?? 0} onChange={setJournalPage} />
          </div>
        </Card>
      )}

      {activeTab === "settlements" && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Customer Receipts
                </h3>
                <p className="text-xs text-slate-500">
                  Receipts credit accounts receivable and increase cash/bank.
                </p>
              </div>
              <Button
                size="sm"
                icon={<Plus size={15} />}
                onClick={openCustomerReceipt}
              >
                Record Receipt
              </Button>
            </div>
            <div className="space-y-3">
              {customerReceipts.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No customer receipts recorded.
                </p>
              ) : (
                customerReceipts.map((receipt) => (
                  <div
                    key={receipt.id}
                    className="rounded-xl border border-slate-100 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">
                          {receipt.customer?.name ?? receipt.customerId}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(receipt.receiptDate)} ·{" "}
                          {receipt.paymentMethod}
                          {receipt.reference ? ` · ${receipt.reference}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-emerald-600">
                          {formatCurrency(receipt.amount)}
                        </span>
                        {can("customers", "delete") && (
                          <button
                            onClick={() => handleDeleteCustomerReceipt(receipt)}
                            disabled={deleteCustomerReceiptMut.isPending}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all disabled:opacity-50"
                            title="Delete receipt"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    {receipt.notes && (
                      <p className="mt-2 text-sm text-slate-500">
                        {receipt.notes}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Pagination page={receiptPage} pageSize={PAGE_SIZE} total={receiptPageData.data?.total ?? 0} onChange={setReceiptPage} />
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Supplier Payments
                </h3>
                <p className="text-xs text-slate-500">
                  Payments debit accounts payable and reduce cash/bank.
                </p>
              </div>
              <Button
                size="sm"
                icon={<Plus size={15} />}
                onClick={openSupplierPayment}
              >
                Record Payment
              </Button>
            </div>
            <div className="space-y-3">
              {supplierPayments.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No supplier payments recorded.
                </p>
              ) : (
                supplierPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="rounded-xl border border-slate-100 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">
                          {payment.supplier?.name ?? payment.supplierId}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(payment.paymentDate)} ·{" "}
                          {payment.paymentMethod}
                          {payment.reference ? ` · ${payment.reference}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-rose-600">
                          {formatCurrency(payment.amount)}
                        </span>
                        {can("suppliers", "delete") && (
                          <button
                            onClick={() => handleDeleteSupplierPayment(payment)}
                            disabled={deleteSupplierPaymentMut.isPending}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all disabled:opacity-50"
                            title="Delete payment"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    {payment.notes && (
                      <p className="mt-2 text-slate-500">{payment.notes}</p>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Pagination page={paymentPage} pageSize={PAGE_SIZE} total={paymentPageData.data?.total ?? 0} onChange={setPaymentPage} />
            </div>
          </Card>
        </div>
      )}

      <Modal
        isOpen={showAccountModal}
        onClose={() => {
          setShowAccountModal(false);
          setAccountError("");
          setAccountFieldErrors({});
        }}
        title={editingAccount ? "Edit Account" : "Add Account"}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setShowAccountModal(false);
                setAccountError("");
                setAccountFieldErrors({});
              }}
            >
              Cancel
            </Button>
            <Button
              loading={createAccountMut.isPending || updateAccountMut.isPending}
              disabled={!accountForm.code.trim() || !accountForm.name.trim()}
              onClick={handleSaveAccount}
            >
              Save Account
            </Button>
          </>
        }
      >
        {accountError && (
          <div className="mb-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {accountError}
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            label="Account Code"
            value={accountForm.code}
            error={accountFieldErrors.code}
            onChange={(e) =>
              setAccountForm((current) => ({
                ...current,
                code: e.target.value,
              }))
            }
            placeholder="1000"
            required
          />
          <Input
            label="Account Name"
            value={accountForm.name}
            error={accountFieldErrors.name}
            onChange={(e) =>
              setAccountForm((current) => ({
                ...current,
                name: e.target.value,
              }))
            }
            placeholder="Cash on Hand"
            required
          />
          <Select
            label="Account Type"
            value={accountForm.type}
            onChange={(e) =>
              setAccountForm((current) => ({
                ...current,
                type: e.target.value as AccountType,
              }))
            }
            options={ACCOUNT_TYPE_OPTIONS}
          />
          <Select
            label="Parent Account"
            value={accountForm.parentId}
            onChange={(e) =>
              setAccountForm((current) => ({
                ...current,
                parentId: e.target.value,
              }))
            }
            options={accountOptions.filter(
              (option) => option.value !== editingAccount?.id,
            )}
            placeholder="None"
          />
          <Input
            label="Category"
            value={accountForm.category}
            onChange={(e) =>
              setAccountForm((current) => ({
                ...current,
                category: e.target.value,
              }))
            }
            placeholder="current_asset"
          />
          <Select
            label="Status"
            value={accountForm.isActive ? "active" : "inactive"}
            onChange={(e) =>
              setAccountForm((current) => ({
                ...current,
                isActive: e.target.value === "active",
              }))
            }
            options={[
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>
        <div className="mt-4">
          <Textarea
            label="Description"
            value={accountForm.description}
            onChange={(e) =>
              setAccountForm((current) => ({
                ...current,
                description: e.target.value,
              }))
            }
            rows={4}
            placeholder="Optional notes about the account"
          />
        </div>
      </Modal>

      <Modal
        isOpen={showEntryModal}
        onClose={() => setShowEntryModal(false)}
        title={editingEntry ? "Edit Journal Entry" : "New Journal Entry"}
        size="xl"
        footer={
          <>
            <div className="mr-auto rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Debits {formatCurrency(lineTotals.debit)} · Credits{" "}
              {formatCurrency(lineTotals.credit)}
            </div>
            <Button variant="ghost" onClick={() => setShowEntryModal(false)}>
              Cancel
            </Button>
            <Button
              loading={createJournalMut.isPending || updateJournalMut.isPending}
              onClick={handleSaveEntry}
            >
              Save Entry
            </Button>
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-3">
          <Input
            label="Entry Date"
            type="date"
            value={entryForm.entryDate}
            onChange={(e) =>
              setEntryForm((current) => ({
                ...current,
                entryDate: e.target.value,
              }))
            }
          />
          <Input
            label="Reference"
            value={entryForm.reference}
            onChange={(e) =>
              setEntryForm((current) => ({
                ...current,
                reference: e.target.value,
              }))
            }
            placeholder="Optional"
          />
          <Input
            label="Description"
            value={entryForm.description}
            onChange={(e) =>
              setEntryForm((current) => ({
                ...current,
                description: e.target.value,
              }))
            }
            placeholder="Journal description"
          />
        </div>

        <div className="mt-6 space-y-4">
          {entryForm.lines.map((line, index) => (
            <div
              key={`line-${index}`}
              className="rounded-2xl border border-slate-100 p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  Line {index + 1}
                </h4>
                {entryForm.lines.length > 2 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setEntryForm((current) => ({
                        ...current,
                        lines: current.lines.filter(
                          (_, lineIndex) => lineIndex !== index,
                        ),
                      }))
                    }
                  >
                    Remove
                  </Button>
                )}
              </div>
              <div className="grid gap-4 lg:grid-cols-5">
                <Select
                  label="Account"
                  value={line.accountId}
                  onChange={(e) =>
                    setEntryForm((current) => ({
                      ...current,
                      lines: current.lines.map((item, lineIndex) =>
                        lineIndex === index
                          ? { ...item, accountId: e.target.value }
                          : item,
                      ),
                    }))
                  }
                  options={accountOptions}
                  placeholder="Select account"
                />
                <Select
                  label="Location"
                  value={line.locationId}
                  onChange={(e) =>
                    setEntryForm((current) => ({
                      ...current,
                      lines: current.lines.map((item, lineIndex) =>
                        lineIndex === index
                          ? { ...item, locationId: e.target.value }
                          : item,
                      ),
                    }))
                  }
                  options={locationOptions}
                  placeholder="Optional"
                />
                <Input
                  label="Description"
                  value={line.description}
                  onChange={(e) =>
                    setEntryForm((current) => ({
                      ...current,
                      lines: current.lines.map((item, lineIndex) =>
                        lineIndex === index
                          ? { ...item, description: e.target.value }
                          : item,
                      ),
                    }))
                  }
                  placeholder="Narration"
                />
                <Input
                  label="Debit"
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.debit}
                  onChange={(e) =>
                    setEntryForm((current) => ({
                      ...current,
                      lines: current.lines.map((item, lineIndex) =>
                        lineIndex === index
                          ? { ...item, debit: e.target.value }
                          : item,
                      ),
                    }))
                  }
                />
                <Input
                  label="Credit"
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.credit}
                  onChange={(e) =>
                    setEntryForm((current) => ({
                      ...current,
                      lines: current.lines.map((item, lineIndex) =>
                        lineIndex === index
                          ? { ...item, credit: e.target.value }
                          : item,
                      ),
                    }))
                  }
                />
              </div>
            </div>
          ))}
          <Button
            variant="outline"
            icon={<ArrowDownUp size={15} />}
            onClick={() =>
              setEntryForm((current) => ({
                ...current,
                lines: [...current.lines, createEmptyLine()],
              }))
            }
          >
            Add Line
          </Button>
        </div>
      </Modal>

      <Modal
        isOpen={showReceiptModal}
        onClose={() => setShowReceiptModal(false)}
        title="Record Customer Receipt"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowReceiptModal(false)}>
              Cancel
            </Button>
            <Button
              loading={createCustomerReceiptMut.isPending}
              disabled={
                !receiptForm.customerId ||
                !receiptForm.locationId ||
                !Number(receiptForm.amount)
              }
              onClick={handleSaveReceipt}
            >
              Save Receipt
            </Button>
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Select
            label="Customer"
            value={receiptForm.customerId}
            onChange={(e) =>
              setReceiptForm((current) => ({
                ...current,
                customerId: e.target.value,
              }))
            }
            options={customerOptions}
            placeholder="Select customer"
          />
          <Select
            label="Location"
            value={receiptForm.locationId}
            onChange={(e) =>
              setReceiptForm((current) => ({
                ...current,
                locationId: e.target.value,
              }))
            }
            options={locationOptions}
            placeholder="Select location"
          />
          <Input
            label="Receipt Date"
            type="date"
            value={receiptForm.receiptDate}
            onChange={(e) =>
              setReceiptForm((current) => ({
                ...current,
                receiptDate: e.target.value,
              }))
            }
          />
          <Select
            label="Payment Method"
            value={receiptForm.paymentMethod}
            onChange={(e) =>
              setReceiptForm((current) => ({
                ...current,
                paymentMethod: e.target.value as SettlementPaymentMethod,
              }))
            }
            options={[
              { value: "cash", label: "Cash" },
              { value: "card", label: "Card" },
              { value: "transfer", label: "Transfer" },
            ]}
          />
          <Input
            label="Amount"
            type="number"
            min="0"
            step="0.01"
            value={receiptForm.amount}
            onChange={(e) =>
              setReceiptForm((current) => ({
                ...current,
                amount: e.target.value,
              }))
            }
            placeholder="0.00"
          />
          <Input
            label="Reference"
            value={receiptForm.reference}
            onChange={(e) =>
              setReceiptForm((current) => ({
                ...current,
                reference: e.target.value,
              }))
            }
            placeholder="Receipt no."
          />
        </div>
        <div className="mt-4">
          <Textarea
            label="Notes"
            value={receiptForm.notes}
            onChange={(e) =>
              setReceiptForm((current) => ({
                ...current,
                notes: e.target.value,
              }))
            }
            rows={4}
            placeholder="Optional notes"
          />
        </div>
      </Modal>

      <Modal
        isOpen={showSupplierPaymentModal}
        onClose={() => setShowSupplierPaymentModal(false)}
        title="Record Supplier Payment"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setShowSupplierPaymentModal(false)}
            >
              Cancel
            </Button>
            <Button
              loading={createSupplierPaymentMut.isPending}
              disabled={
                !supplierPaymentForm.supplierId ||
                !supplierPaymentForm.locationId ||
                !Number(supplierPaymentForm.amount)
              }
              onClick={handleSaveSupplierPayment}
            >
              Save Payment
            </Button>
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Select
            label="Supplier"
            value={supplierPaymentForm.supplierId}
            onChange={(e) =>
              setSupplierPaymentForm((current) => ({
                ...current,
                supplierId: e.target.value,
              }))
            }
            options={supplierOptions}
            placeholder="Select supplier"
          />
          <Select
            label="Location"
            value={supplierPaymentForm.locationId}
            onChange={(e) =>
              setSupplierPaymentForm((current) => ({
                ...current,
                locationId: e.target.value,
              }))
            }
            options={locationOptions}
            placeholder="Select location"
          />
          <Input
            label="Payment Date"
            type="date"
            value={supplierPaymentForm.paymentDate}
            onChange={(e) =>
              setSupplierPaymentForm((current) => ({
                ...current,
                paymentDate: e.target.value,
              }))
            }
          />
          <Select
            label="Payment Method"
            value={supplierPaymentForm.paymentMethod}
            onChange={(e) =>
              setSupplierPaymentForm((current) => ({
                ...current,
                paymentMethod: e.target.value as SettlementPaymentMethod,
              }))
            }
            options={[
              { value: "cash", label: "Cash" },
              { value: "card", label: "Card" },
              { value: "transfer", label: "Transfer" },
            ]}
          />
          <Input
            label="Amount"
            type="number"
            min="0"
            step="0.01"
            value={supplierPaymentForm.amount}
            onChange={(e) =>
              setSupplierPaymentForm((current) => ({
                ...current,
                amount: e.target.value,
              }))
            }
            placeholder="0.00"
          />
          <Input
            label="Reference"
            value={supplierPaymentForm.reference}
            onChange={(e) =>
              setSupplierPaymentForm((current) => ({
                ...current,
                reference: e.target.value,
              }))
            }
            placeholder="Payment ref."
          />
        </div>
        <div className="mt-4">
          <Textarea
            label="Notes"
            value={supplierPaymentForm.notes}
            onChange={(e) =>
              setSupplierPaymentForm((current) => ({
                ...current,
                notes: e.target.value,
              }))
            }
            rows={4}
            placeholder="Optional notes"
          />
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteReceiptTarget}
        onClose={() => setDeleteReceiptTarget(null)}
        onConfirm={confirmDeleteCustomerReceipt}
        loading={deleteCustomerReceiptMut.isPending}
        title="Delete Customer Receipt"
        message={`Delete customer receipt for ${deleteReceiptTarget?.customer?.name ?? deleteReceiptTarget?.customerId}? This will reverse all journal entries.`}
        confirmLabel="Delete"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={!!deletePaymentTarget}
        onClose={() => setDeletePaymentTarget(null)}
        onConfirm={confirmDeleteSupplierPayment}
        loading={deleteSupplierPaymentMut.isPending}
        title="Delete Supplier Payment"
        message={`Delete supplier payment to ${deletePaymentTarget?.supplier?.name ?? deletePaymentTarget?.supplierId}? This will reverse all journal entries.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
