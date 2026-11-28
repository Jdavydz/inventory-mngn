import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, ArrowLeft, Pill, CheckCircle2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import api from "../../lib/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email });
    } catch {
      // Always show success to prevent email enumeration
    }
    setLoading(false);
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/30 to-slate-50 flex flex-col">
      <div className="flex items-center px-8 py-5">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 transition-colors"
        >
          <ArrowLeft size={16} /> Go Back
        </Link>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 pb-12">
        <div className="w-full max-w-md animate-fade-in">
          <div className="flex justify-center mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-200">
                <Pill size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">Inventory &amp; Operations</h1>
                <p className="text-xs text-slate-500">Inventory Management</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-8">
            {sent ? (
              <div className="text-center py-4">
                <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 size={32} className="text-emerald-500" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 mb-2">
                  Check your email
                </h2>
                <p className="text-sm text-slate-500 mb-6">
                  We sent a password reset link to <strong>{email}</strong>
                </p>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setSent(false)}
                >
                  Try a different email
                </Button>
                <p className="text-sm text-slate-500 mt-4">
                  Back to{" "}
                  <Link
                    to="/login"
                    className="text-indigo-600 font-medium hover:underline"
                  >
                    Sign In
                  </Link>
                </p>
              </div>
            ) : (
              <>
                <div className="mb-7">
                  <h2 className="text-2xl font-bold text-slate-900">
                    Forgot Password?
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Enter your email address and we'll send you a reset link.
                  </p>
                </div>
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  <Input
                    label="Email"
                    type="email"
                    placeholder="info@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    leftIcon={<Mail size={16} />}
                    required
                  />
                  <Button
                    type="submit"
                    size="lg"
                    loading={loading}
                    className="w-full rounded-xl"
                  >
                    Send Reset Link
                  </Button>
                </form>
                <p className="text-center text-sm text-slate-500 mt-6">
                  Remembered your password?{" "}
                  <Link
                    to="/login"
                    className="font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Sign In
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
