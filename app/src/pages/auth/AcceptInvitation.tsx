import { getApiErrorDetails } from "../../utils/apiErrors";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Eye,
  EyeOff,
  Lock,
  User,
  Pill,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useValidateInvitation, useAcceptInvitation } from "../../hooks/useApi";
import { useAuthStore } from "../../store/authStore";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  administrator: "Administrator",
  cashier: "Cashier",
  store_keeper: "Store Keeper",
};

export default function AcceptInvitation() {
  const { token = "" } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const {
    data: invite,
    isLoading: loadingInvite,
    error: inviteError,
  } = useValidateInvitation(token);
  const acceptMutation = useAcceptInvitation();

  const [form, setForm] = useState({
    name: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formError, setFormError] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const name = form.name || invite?.name;
    if (!name?.trim()) {
      setFormError("Please enter your name");
      return;
    }
    if (form.password.length < 8) {
      setFormError("Password must be at least 8 characters");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setFormError("Passwords do not match");
      return;
    }

    try {
      const data = await acceptMutation.mutateAsync({
        token,
        name: name.trim(),
        password: form.password,
        password_confirmation: form.confirmPassword,
      });
      setAuth(data.token, data.user);
      navigate("/dashboard");
    } catch (err) {
      const errorDetails = getApiErrorDetails(err);
      const msg =
        errorDetails.message ??
        Object.values(errorDetails.errors ?? {})[0]?.[0] ??
        "Failed to accept invitation";
      setFormError(Array.isArray(msg) ? msg[0] : msg);
    }
  };

  // ── Loading state ────────────────────────────────────────
  if (loadingInvite) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-gray-500">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <p>Validating invitation…</p>
        </div>
      </div>
    );
  }

  // ── Invalid / expired token ──────────────────────────────
  if (inviteError || !invite) {
    const status = getApiErrorDetails(inviteError).status;
    const isExpired = status === 410;
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center space-y-4">
          <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="h-7 w-7 text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">
            {isExpired ? "Invitation Expired" : "Invalid Invitation"}
          </h2>
          <p className="text-gray-500 text-sm">
            {isExpired
              ? "This invitation link has expired or has already been used."
              : "This invitation link is invalid or no longer available."}
          </p>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => navigate("/login")}
          >
            Back to Login
          </Button>
        </div>
      </div>
    );
  }

  // ── Accept form ──────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto">
            <Pill className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-800">
            Accept Invitation
          </h1>
          <p className="text-sm text-gray-500">
            You've been invited by{" "}
            <span className="font-medium text-gray-700">
              {invite.invited_by}
            </span>{" "}
            to join as{" "}
            <span className="inline-block bg-blue-100 text-blue-700 text-xs font-semibold px-2 py-0.5 rounded-full">
              {ROLE_LABELS[invite.role] ?? invite.role}
            </span>
          </p>
          <p className="text-xs text-gray-400">{invite.email}</p>
        </div>

        {/* Error */}
        {formError && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {formError}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Full Name
            </label>
            <Input
              name="name"
              type="text"
              placeholder={invite.name ?? "Enter your full name"}
              value={form.name}
              onChange={handleChange}
              leftIcon={<User className="h-4 w-4 text-gray-400" />}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Input
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a password (min 8 chars)"
                value={form.password}
                onChange={handleChange}
                leftIcon={<Lock className="h-4 w-4 text-gray-400" />}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Confirm Password
            </label>
            <div className="relative">
              <Input
                name="confirmPassword"
                type={showConfirm ? "text" : "password"}
                placeholder="Repeat your password"
                value={form.confirmPassword}
                onChange={handleChange}
                leftIcon={<Lock className="h-4 w-4 text-gray-400" />}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={acceptMutation.isPending}
          >
            {acceptMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Creating account…
              </>
            ) : (
              "Create Account & Join"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
