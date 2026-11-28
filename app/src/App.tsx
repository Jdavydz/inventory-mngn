import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Layout from "./components/layout/Layout";
import { ToastProvider } from "./components/ui/Toast";

const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const VerifyEmail = lazy(() => import("./pages/auth/VerifyEmail"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const AcceptInvitation = lazy(() => import("./pages/auth/AcceptInvitation"));
const Dashboard = lazy(() => import("./pages/dashboard/Dashboard"));
const Inventory = lazy(() => import("./pages/inventory/Inventory"));
const InventoryOperations = lazy(() => import("./pages/inventory/InventoryOperations"));
const ServiceOrders = lazy(() => import("./pages/service/ServiceOrders"));
const Sales = lazy(() => import("./pages/sales/Sales"));
const NewSale = lazy(() => import("./pages/sales/NewSale"));
const Purchases = lazy(() => import("./pages/purchases/Purchases"));
const Transfers = lazy(() => import("./pages/transfers/Transfers"));
const Customers = lazy(() => import("./pages/customers/Customers"));
const Suppliers = lazy(() => import("./pages/suppliers/Suppliers"));
const Accounting = lazy(() => import("./pages/accounting/Accounting"));
const CashManagement = lazy(() => import("./pages/cash/CashManagement"));
const Expenses = lazy(() => import("./pages/expenses/Expenses"));
const Reports = lazy(() => import("./pages/reports/Reports"));
const Users = lazy(() => import("./pages/users/Users"));
const Settings = lazy(() => import("./pages/settings/Settings"));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <div
              className="flex min-h-screen items-center justify-center text-sm text-slate-500"
              role="status"
              aria-live="polite"
            >
              Loading page…
            </div>
          }
        >
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/invite/:token" element={<AcceptInvitation />} />

          {/* Protected routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="operations" element={<InventoryOperations />} />
            <Route path="service-orders" element={<ServiceOrders />} />
            <Route path="sales" element={<Sales />} />
            <Route path="sales/new" element={<NewSale />} />
            <Route path="purchases" element={<Purchases />} />
            <Route path="transfers" element={<Transfers />} />
            <Route path="customers" element={<Customers />} />
            <Route path="suppliers" element={<Suppliers />} />
            <Route path="accounting" element={<Accounting />} />
            <Route path="cash" element={<CashManagement />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="reports" element={<Reports />} />
            <Route path="users" element={<Users />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </ToastProvider>
  );
}
