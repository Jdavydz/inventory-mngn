// ── Auth ──────────────────────────────────────────────────────────────────────
export type UserRole =
  | "super_admin"
  | "administrator"
  | "cashier"
  | "store_keeper";

export type PermissionModule =
  | "dashboard"
  | "inventory"
  | "sales"
  | "purchases"
  | "transfers"
  | "customers"
  | "suppliers"
  | "cash"
  | "expenses"
  | "reports"
  | "users"
  | "settings";

export type PermissionAction = "view" | "add" | "edit" | "delete";
export type UserPermissions = Partial<
  Record<PermissionModule, PermissionAction[]>
>;

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  phone?: string;
  location?: string;
  locationId?: string | number;
  permissions?: UserPermissions;
  isActive: boolean;
  lastLogin?: string;
  createdAt: string;
}

// ── Location ──────────────────────────────────────────────────────────────────
export type LocationType = "warehouse" | "shop";

export interface Location {
  id: string;
  name: string;
  type: LocationType;
  address?: string;
  manager?: string;
  isActive: boolean;
}

// ── Product ───────────────────────────────────────────────────────────────────
export interface Product {
  id: string;
  name: string;
  genericName?: string;
  brandName?: string;
  manufacturer?: string;
  sku: string;
  barcode?: string;
  category: string;
  unit: string;
  form?: string;
  strength?: string;
  costPrice: number;
  unitCost?: number;
  sellingPrice: number;
  wholesalePrice?: number;
  reorderLevel: number;
  maxStockLevel?: number;
  requiresPrescription?: boolean;
  expiryDate?: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  variants?: ProductVariant[];
}

export interface ProductVariant {
  id: string;
  productId: string;
  name: string;
  sku: string;
  barcode?: string;
  attributes?: Record<string, string>;
  costPrice: number;
  sellingPrice: number;
  reorderLevel?: number;
  isActive: boolean;
}

export interface StockItem {
  id: string;
  productId: string;
  product: Product;
  locationId: string;
  location: Location;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  batchNumber?: string;
  expiryDate?: string;
  updatedAt: string;
  productVariantId?: string;
  variant?: ProductVariant;
  serialNumber?: string;
  warrantyUntil?: string;
}

// ── Customer ──────────────────────────────────────────────────────────────────
export type CustomerType = "wholesale" | "retail";

export interface Customer {
  id: string;
  type: CustomerType;
  name: string;
  contactPerson?: string;
  email?: string;
  phone: string;
  address?: string;
  creditLimit?: number;
  paymentTerms?: string;
  balance: number;
  totalPurchases: number;
  isActive: boolean;
  createdAt: string;
}

// ── Supplier ──────────────────────────────────────────────────────────────────
export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone: string;
  address?: string;
  paymentTerms?: string;
  rating?: number;
  balance: number;
  isActive: boolean;
  createdAt: string;
}

// ── Sales ─────────────────────────────────────────────────────────────────────
export type PaymentMethod = "cash" | "card" | "transfer" | "credit";
export type SaleStatus = "completed" | "pending" | "cancelled" | "refunded";

export interface SaleItem {
  id: string;
  productId: string;
  product: Product;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  customerId?: string;
  customer?: Customer;
  locationId: string;
  location: Location;
  cashierId: string;
  cashier: User;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amountPaid: number;
  change: number;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  notes?: string;
  createdAt: string;
}

// ── Purchase ──────────────────────────────────────────────────────────────────
export type PurchaseStatus = "pending" | "received" | "partial" | "cancelled";

export interface PurchaseItem {
  id: string;
  productId: string;
  product: Product;
  quantity: number;
  receivedQuantity: number;
  unitCost: number;
  total: number;
  expiryDate?: string;
  batchNumber?: string;
}

export interface Purchase {
  id: string;
  poNumber: string;
  supplierId: string;
  supplier: Supplier;
  locationId: string;
  location: Location;
  items: PurchaseItem[];
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  status: PurchaseStatus;
  expectedDate?: string;
  receivedDate?: string;
  notes?: string;
  createdAt: string;
}

// ── Stock Transfer ────────────────────────────────────────────────────────────
export type TransferStatus =
  | "pending"
  | "approved"
  | "dispatched"
  | "received"
  | "cancelled";

export interface TransferItem {
  id: string;
  productId: string;
  product: Product;
  requestedQuantity: number;
  approvedQuantity?: number;
  dispatchedQuantity?: number;
  receivedQuantity?: number;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  fromLocationId: string;
  fromLocation: Location;
  toLocationId: string;
  toLocation: Location;
  requestedById: string;
  requestedBy: User;
  approvedById?: string;
  approvedBy?: User;
  items: TransferItem[];
  status: TransferStatus;
  notes?: string;
  requestedAt: string;
  approvedAt?: string;
  dispatchedAt?: string;
  receivedAt?: string;
}

// ── Stock Adjustment ──────────────────────────────────────────────────────────
export type AdjustmentReason =
  | "returned_goods"
  | "damaged"
  | "expired"
  | "count_correction"
  | "other";
export type AdjustmentStatus = "pending" | "approved" | "rejected";

export interface StockAdjustment {
  id: string;
  productId: string;
  product: Product;
  locationId: string;
  location: Location;
  quantity: number;
  reason: AdjustmentReason;
  notes?: string;
  status: AdjustmentStatus;
  requestedById: string;
  requestedBy: User;
  approvedById?: string;
  createdAt: string;
}

// ── Cash ──────────────────────────────────────────────────────────────────────
export type CashTransactionType =
  | "sale"
  | "purchase"
  | "expense"
  | "salary"
  | "logistics"
  | "deposit"
  | "withdrawal"
  | "miscellaneous"
  | "customer_receipt"
  | "supplier_payment"
  | "customer_refund";

export interface CashTransaction {
  id: string;
  type: CashTransactionType;
  amount: number;
  description: string;
  locationId: string;
  location: Location;
  processedById: string;
  processedBy: User;
  reference?: string;
  createdAt: string;
}

export interface CustomerReceipt {
  id: string;
  customerId: string;
  customer?: Customer;
  locationId: string;
  location?: Location;
  recordedById?: string;
  recordedBy?: User;
  receiptDate: string;
  paymentMethod: Exclude<PaymentMethod, "credit">;
  amount: number;
  reference?: string;
  notes?: string;
  createdAt?: string;
}

export interface SupplierPayment {
  id: string;
  supplierId: string;
  supplier?: Supplier;
  locationId: string;
  location?: Location;
  recordedById?: string;
  recordedBy?: User;
  paymentDate: string;
  paymentMethod: Exclude<PaymentMethod, "credit">;
  amount: number;
  reference?: string;
  notes?: string;
  createdAt?: string;
}

// ── Enterprise Accounting Controls ───────────────────────────────────────────
export type PeriodStatus = "open" | "closed" | "locked";

export interface AccountingPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  closedById?: string;
  closedBy?: User;
  closedAt?: string;
  lockedById?: string;
  lockedBy?: User;
  lockedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type ApprovalStatus = "pending" | "approved" | "rejected";
export type DocumentType =
  | "journal_entry"
  | "credit_note"
  | "debit_note"
  | "adjustment";

export interface DocumentApproval {
  id: string;
  documentType: DocumentType;
  documentId: string;
  submittedById: string;
  submittedBy?: User;
  submittedAt: string;
  approvedById?: string;
  approvedBy?: User;
  approvedAt?: string;
  rejectedById?: string;
  rejectedBy?: User;
  rejectedAt?: string;
  rejectionReason?: string;
  status: ApprovalStatus;
  document?: unknown; // The actual document (JournalEntry, CreditNote, etc.)
  createdAt?: string;
  updatedAt?: string;
}

export type CreditNoteReason =
  | "return"
  | "discount"
  | "error_correction"
  | "other";
export type CreditNoteStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected";

export interface CreditNoteItem {
  id?: string;
  creditNoteId?: string;
  productId?: string;
  product?: Product;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
}

export interface CreditNote {
  id: string;
  creditNoteNumber: string;
  saleId?: string;
  sale?: Sale;
  customerId: string;
  customer?: Customer;
  locationId: string;
  location?: Location;
  issuedById: string;
  issuedBy?: User;
  issueDate: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  reason: CreditNoteReason;
  notes?: string;
  status: CreditNoteStatus;
  refundMethod?: "store_credit" | "cash";
  restock?: boolean;
  items: CreditNoteItem[];
  createdAt?: string;
  updatedAt?: string;
}

export type DebitNoteReason =
  | "return"
  | "quality_issue"
  | "error_correction"
  | "other";
export type DebitNoteStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected";

export interface DebitNoteItem {
  id?: string;
  debitNoteId?: string;
  productId?: string;
  purchaseItemId?: string;
  product?: Product;
  description: string;
  quantity: number;
  unitCost: number;
  total: number;
}

export interface DebitNote {
  id: string;
  debitNoteNumber: string;
  purchaseId?: string;
  purchase?: Purchase;
  supplierId: string;
  supplier?: Supplier;
  locationId: string;
  location?: Location;
  issuedById: string;
  issuedBy?: User;
  issueDate: string;
  subtotal: number;
  tax: number;
  total: number;
  reason: DebitNoteReason;
  notes?: string;
  status: DebitNoteStatus;
  items: DebitNoteItem[];
  createdAt?: string;
  updatedAt?: string;
}

// ── Expense ───────────────────────────────────────────────────────────────────
export type ExpenseCategory =
  | "salaries"
  | "logistics"
  | "utilities"
  | "rent"
  | "maintenance"
  | "marketing"
  | "miscellaneous";

export interface Expense {
  id: string;
  category: ExpenseCategory;
  amount: number;
  title?: string;
  name?: string;
  description: string;
  notes?: string;
  locationId: string;
  location: Location;
  date: string;
  approvedById?: string;
  receipt?: string;
  createdAt: string;
}

// ── Accounting ───────────────────────────────────────────────────────────────
export type AccountType =
  | "asset"
  | "liability"
  | "equity"
  | "income"
  | "expense";

export interface Account {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  category?: string;
  parentId?: string | null;
  parent?: Account | null;
  description?: string;
  isSystem: boolean;
  isActive: boolean;
  createdAt?: string;
}

export interface JournalEntryLine {
  id?: string;
  accountId: string;
  account?: Account;
  locationId?: string | null;
  partyType?: "customer" | "supplier" | null;
  partyId?: string | number | null;
  description?: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  entryNumber: string;
  entryDate: string;
  sourceType?: string | null;
  sourceId?: string | number | null;
  reference?: string | null;
  description: string;
  status?: "draft" | "pending_approval" | "posted" | "rejected";
  createdById?: string;
  createdBy?: User;
  approvedById?: string;
  approvedBy?: User;
  approvedAt?: string | null;
  postedAt?: string | null;
  lines: JournalEntryLine[];
  createdAt?: string;
}

export interface TrialBalanceLine {
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  totalDebit: number;
  totalCredit: number;
  balance: number;
}

export interface TrialBalanceReport {
  accounts: TrialBalanceLine[];
  totals: {
    debits: number;
    credits: number;
  };
}

export interface AccountingStatementLine {
  accountId?: string | null;
  code: string;
  name: string;
  type: AccountType;
  amount: number;
}

export interface ProfitAndLossReport {
  income: AccountingStatementLine[];
  expenses: AccountingStatementLine[];
  totals: {
    income: number;
    expenses: number;
    netProfit: number;
  };
}

export interface StatementOfFinancialPositionReport {
  assets: AccountingStatementLine[];
  liabilities: AccountingStatementLine[];
  equity: AccountingStatementLine[];
  totals: {
    assets: number;
    liabilities: number;
    equity: number;
  };
}

export interface CashFlowReport {
  items: Array<{
    sourceType: string;
    section: string;
    inflow: number;
    outflow: number;
    net: number;
  }>;
  totals: {
    inflow: number;
    outflow: number;
    netChange: number;
  };
}

export interface TaxReport {
  outputTax: number;
  inputTax: number;
  netTaxPayable: number;
}

export interface PartyBalanceItem {
  id: string;
  name: string;
  balance: number;
}

export interface AccountingOverview {
  trialBalance: TrialBalanceReport;
  profitAndLoss: ProfitAndLossReport;
  incomeStatement: ProfitAndLossReport;
  statementOfFinancialPosition: StatementOfFinancialPositionReport;
  cashFlow: CashFlowReport;
  tax: TaxReport;
  debtors: { items: PartyBalanceItem[] };
  creditors: { items: PartyBalanceItem[] };
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export interface DashboardStats {
  totalRevenue?: number;
  revenueChange?: number;
  totalSales?: number;
  salesChange?: number;
  totalProducts?: number;
  lowStockCount?: number;
  totalCustomers?: number;
  customersChange?: number;
  pendingTransfers?: number;
  pendingAdjustments?: number;
  expiringProducts?: number;
  totalExpenses?: number;
  revenueGrowth?: number;
  lowStock?: number;
  expiringSoon?: number;
  pendingPurchases?: number;
  newCustomersThisMonth?: number;
  revenueTrend?: Array<{ month: string; revenue: number }>;
  topProducts?: Array<{ name: string; total_revenue: number }>;
  reorderNeeded?: number;
  slowMovingStock?: number;
  inventoryValuation?: number;
  costOfGoodsSold?: number;
  grossProfit?: number;
  grossMarginPercent?: number;
  openServiceOrders?: number;
}
