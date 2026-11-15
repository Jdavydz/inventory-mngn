import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../lib/api";
import { useAuthStore } from "../store/authStore";

/** Returns location_id param if the current user is scoped to a location */
function useLocationScope(): Record<string, any> {
  const user = useAuthStore((s) => s.user);
  if (!user || user.role === "super_admin" || user.role === "administrator")
    return {};
  if (user.locationId) return { location_id: user.locationId };
  return {};
}

// ── Dashboard ────────────────────────────────────────────
export function useDashboardStats() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get("/dashboard/stats").then((r) => r.data),
  });
}

// ── Locations ────────────────────────────────────────────
export function useLocations() {
  return useQuery({
    queryKey: ["locations"],
    queryFn: () => api.get("/locations").then((r) => r.data.data),
  });
}

export function useCreateLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/locations", data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["locations"] }),
  });
}

export function useUpdateLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/locations/${id}`, data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["locations"] }),
  });
}

export function useDeleteLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/locations/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["locations"] }),
  });
}

// ── Products ─────────────────────────────────────────────
export function useProducts(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["products", params],
    queryFn: () => api.get("/products", { params }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/products", data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/products/${id}`, data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/products/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

// ── Stock ────────────────────────────────────────────────
export function useStock(params?: Record<string, any>) {
  const scope = useLocationScope();
  const merged = { ...scope, ...params };
  return useQuery({
    queryKey: ["stock", merged],
    queryFn: () =>
      api.get("/stock", { params: merged }).then((r) => r.data.data),
  });
}

export function useUpdateStock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/stock/${id}`, data).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

// ── Customers ────────────────────────────────────────────
export function useCustomers(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["customers", params],
    queryFn: () => api.get("/customers", { params }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/customers", data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/customers/${id}`, data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

export function useDeleteCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/customers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

// ── Suppliers ────────────────────────────────────────────
export function useSuppliers(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["suppliers", params],
    queryFn: () => api.get("/suppliers", { params }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/suppliers", data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

export function useUpdateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/suppliers/${id}`, data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

export function useDeleteSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/suppliers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

// ── Sales ────────────────────────────────────────────────
export function useSales(params?: Record<string, any>) {
  const scope = useLocationScope();
  const merged = { ...scope, ...params };
  return useQuery({
    queryKey: ["sales", merged],
    queryFn: () =>
      api.get("/sales", { params: merged }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/sales", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["cash"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useUpdateSaleStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: string }) =>
      api.patch(`/sales/${id}/status`, { status }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sales"] }),
  });
}

export function useDeleteSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/sales/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["cash"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

// ── Purchases ────────────────────────────────────────────
export function usePurchases(params?: Record<string, any>) {
  const scope = useLocationScope();
  const merged = { ...scope, ...params };
  return useQuery({
    queryKey: ["purchases", merged],
    queryFn: () =>
      api.get("/purchases", { params: merged }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreatePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/purchases", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchases"] }),
  });
}

export function useUpdatePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.patch(`/purchases/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
    },
  });
}

export function useDeletePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/purchases/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
    },
  });
}

// ── Transfers ────────────────────────────────────────────
export function useTransfers(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["transfers", params],
    queryFn: () => api.get("/transfers", { params }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/transfers", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["transfers"] }),
  });
}

export function useUpdateTransferStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: string }) =>
      api.patch(`/transfers/${id}/status`, { status }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transfers"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
    },
  });
}

export function useDeleteTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/transfers/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transfers"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

// ── Expenses ─────────────────────────────────────────────
export function useExpenses(params?: Record<string, any>) {
  const scope = useLocationScope();
  const merged = { ...scope, ...params };
  return useQuery({
    queryKey: ["expenses", merged],
    queryFn: () =>
      api.get("/expenses", { params: merged }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/expenses", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["cash"] });
    },
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/expenses/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expenses"] }),
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/expenses/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["cash"] });
    },
  });
}

// ── Cash ─────────────────────────────────────────────────
export function useCashTransactions(params?: Record<string, any>) {
  const scope = useLocationScope();
  const merged = { ...scope, ...params };
  return useQuery({
    queryKey: ["cash", merged],
    queryFn: () =>
      api.get("/cash", { params: merged }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCashSummary(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["cash-summary", params],
    queryFn: () => api.get("/cash/summary", { params }).then((r) => r.data),
  });
}

export function useCreateCashTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/cash", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cash"] });
      qc.invalidateQueries({ queryKey: ["cash-summary"] });
    },
  });
}

// ── Accounting ───────────────────────────────────────────
export function useAccounts() {
  return useQuery({
    queryKey: ["accounts"],
    queryFn: () => api.get("/accounting/accounts").then((r) => r.data.data),
  });
}

export function useCreateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/accounting/accounts", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounts"] }),
  });
}

export function useUpdateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/accounting/accounts/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounts"] }),
  });
}

export function useJournalEntries(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["journal-entries", params],
    queryFn: () =>
      api
        .get("/accounting/journal-entries", { params })
        .then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateJournalEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/accounting/journal-entries", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
    },
  });
}

export function useUpdateJournalEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/accounting/journal-entries/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
    },
  });
}

export function useAccountingOverview(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["accounting-overview", params],
    queryFn: () =>
      api.get("/accounting/reports/overview", { params }).then((r) => r.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCustomerReceipts(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["customer-receipts", params],
    queryFn: () =>
      api
        .get("/accounting/customer-receipts", { params })
        .then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateCustomerReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/accounting/customer-receipts", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customer-receipts"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["cash"] });
      qc.invalidateQueries({ queryKey: ["cash-summary"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteCustomerReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      api.delete(`/accounting/customer-receipts/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customer-receipts"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["cash"] });
      qc.invalidateQueries({ queryKey: ["cash-summary"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useSupplierPayments(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["supplier-payments", params],
    queryFn: () =>
      api
        .get("/accounting/supplier-payments", { params })
        .then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateSupplierPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/accounting/supplier-payments", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supplier-payments"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["cash"] });
      qc.invalidateQueries({ queryKey: ["cash-summary"] });
      qc.invalidateQueries({ queryKey: ["suppliers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteSupplierPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      api.delete(`/accounting/supplier-payments/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supplier-payments"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["cash"] });
      qc.invalidateQueries({ queryKey: ["cash-summary"] });
      qc.invalidateQueries({ queryKey: ["suppliers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

// ── Users ────────────────────────────────────────────────
export function useUsers(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["users", params],
    queryFn: () => api.get("/users", { params }).then((r) => r.data.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/users", data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      api.put(`/users/${id}`, data).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}

// ── Invitations ──────────────────────────────────────────
export function usePendingInvitations() {
  return useQuery({
    queryKey: ["invitations"],
    queryFn: () => api.get("/invitations").then((r) => r.data),
  });
}

export function useCreateInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { email: string; name?: string; role: string }) =>
      api.post("/invitations", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invitations"] }),
  });
}

export function useValidateInvitation(token: string) {
  return useQuery({
    queryKey: ["invitation", token],
    queryFn: () => api.get(`/invitations/${token}`).then((r) => r.data),
    enabled: !!token,
    retry: false,
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (data: { name?: string; phone?: string }) =>
      api.put("/auth/profile", data).then((r) => r.data.user),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (data: {
      current_password: string;
      password: string;
      password_confirmation: string;
    }) => api.put("/auth/password", data).then((r) => r.data),
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: () =>
      api.get("/settings").then(
        (r) =>
          r.data.settings as {
            general: Record<string, unknown> | null;
            notifications: Record<string, unknown> | null;
            appearance: Record<string, unknown> | null;
            security: Record<string, unknown> | null;
          },
      ),
  });
}

export function useUpdateSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      key,
      value,
    }: {
      key: string;
      value: Record<string, unknown>;
    }) =>
      api
        .put(`/settings/${key}`, value)
        .then((r) => r.data.settings as Record<string, unknown>),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}

export function useAcceptInvitation() {
  return useMutation({
    mutationFn: ({
      token,
      name,
      password,
      password_confirmation,
    }: {
      token: string;
      name: string;
      password: string;
      password_confirmation: string;
    }) =>
      api
        .post(`/invitations/${token}/accept`, {
          name,
          password,
          password_confirmation,
        })
        .then((r) => r.data),
  });
}

// ── Accounting Periods ───────────────────────────────────
export function useAccountingPeriods() {
  return useQuery({
    queryKey: ["accounting-periods"],
    queryFn: () => api.get("/accounting/periods").then((r) => r.data),
  });
}

export function useCreatePeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      name: string;
      start_date: string;
      end_date: string;
    }) => api.post("/accounting/periods", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounting-periods"] }),
  });
}

export function useCreateMonthlyPeriods() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { year: number }) =>
      api.post("/accounting/periods/create-monthly", data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounting-periods"] }),
  });
}

export function useClosePeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/accounting/periods/${id}/close`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounting-periods"] }),
  });
}

export function useReopenPeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/accounting/periods/${id}/reopen`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounting-periods"] }),
  });
}

export function useLockPeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/accounting/periods/${id}/lock`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounting-periods"] }),
  });
}

export function useUnlockPeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/accounting/periods/${id}/unlock`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounting-periods"] }),
  });
}

// ── Approvals ────────────────────────────────────────────
export function usePendingApprovals(documentType?: string) {
  return useQuery({
    queryKey: ["approvals-pending", documentType],
    queryFn: () =>
      api
        .get("/approvals/pending", { params: { document_type: documentType } })
        .then((r) => r.data),
  });
}

export function useApprovalHistory(documentType?: string) {
  return useQuery({
    queryKey: ["approvals-history", documentType],
    queryFn: () =>
      api
        .get("/approvals/history", { params: { document_type: documentType } })
        .then((r) => r.data),
  });
}

export function useApproveDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/approvals/${id}/approve`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["approvals-pending"] });
      qc.invalidateQueries({ queryKey: ["approvals-history"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["credit-notes"] });
      qc.invalidateQueries({ queryKey: ["debit-notes"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
    },
  });
}

export function useRejectDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      api.patch(`/approvals/${id}/reject`, { reason }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["approvals-pending"] });
      qc.invalidateQueries({ queryKey: ["approvals-history"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["credit-notes"] });
      qc.invalidateQueries({ queryKey: ["debit-notes"] });
    },
  });
}

// ── Credit Notes ─────────────────────────────────────────
export function useCreditNotes(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["credit-notes", params],
    queryFn: () => api.get("/credit-notes", { params }).then((r) => r.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateCreditNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/credit-notes", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["credit-notes"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useApproveCreditNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/credit-notes/${id}/approve`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["credit-notes"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
    },
  });
}

export function useRejectCreditNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      api.patch(`/credit-notes/${id}/reject`, { reason }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["credit-notes"] });
    },
  });
}

export function useDeleteCreditNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/credit-notes/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["credit-notes"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

// ── Debit Notes ──────────────────────────────────────────
export function useDebitNotes(params?: Record<string, any>) {
  return useQuery({
    queryKey: ["debit-notes", params],
    queryFn: () => api.get("/debit-notes", { params }).then((r) => r.data),
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateDebitNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      api.post("/debit-notes", data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["debit-notes"] });
      qc.invalidateQueries({ queryKey: ["suppliers"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useApproveDebitNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.patch(`/debit-notes/${id}/approve`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["debit-notes"] });
      qc.invalidateQueries({ queryKey: ["suppliers"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
    },
  });
}

export function useRejectDebitNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      api.patch(`/debit-notes/${id}/reject`, { reason }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["debit-notes"] });
    },
  });
}

export function useDeleteDebitNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => api.delete(`/debit-notes/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["debit-notes"] });
      qc.invalidateQueries({ queryKey: ["suppliers"] });
      qc.invalidateQueries({ queryKey: ["accounting-overview"] });
      qc.invalidateQueries({ queryKey: ["journal-entries"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
