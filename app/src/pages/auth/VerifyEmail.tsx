import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, CheckCircle2, XCircle, Loader2, RefreshCw } from "lucide-react";
import logo from "../../assets/logo.png";
import { Button } from "../../components/ui/Button";
import api from "../../lib/api";
import { useAuth } from "../../context/AuthContext";

type Stage = "waiting" | "verifying" | "success" | "error";

export default function VerifyEmail() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token");
  const email = params.get("email") ?? "";
  const { setAuthData } = useAuth();

  const [stage, setStage] = useState<Stage>(token ? "verifying" : "waiting");
  const [errorMsg, setErrorMsg] = useState("");
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  // Auto-verify when the page loads with a token in the URL
  useEffect(() => {
    if (!token) return;
    setStage("verifying");
    api
      .post("/auth/verify-email", { token })
      .then(({ data }) => {
        setAuthData(data.token, data.user);
        setStage("success");
        setTimeout(() => navigate("/dashboard"), 1500);
      })
      .catch((err: unknown) => {
        const e = err as { response?: { data?: { message?: string } } };
        setErrorMsg(e.response?.data?.message ?? "Verification failed.");
        setStage("error");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleResend = async () => {
    if (!email) return;
    setResending(true);
    try {
      await api.post("/auth/resend-verification", { email });
      setResent(true);
    } catch {
      /* ignore */
    }
    setResending(false);
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-indigo-50/30 to-slate-50 flex flex-col items-center justify-center p-4">
      {/* Logo */}
      <div className="flex justify-center mb-8">
        <img src={logo} alt="Jupiter POS" className="h-12" />
      </div>

      <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-8 w-full max-w-md">
        {/* ── Verifying ── */}
        {stage === "verifying" && (
          <div className="text-center py-4 space-y-4">
            <Loader2
              size={40}
              className="animate-spin text-indigo-600 mx-auto"
            />
            <h2 className="text-xl font-bold text-slate-900">
              Verifying your email…
            </h2>
            <p className="text-sm text-slate-500">Just a moment.</p>
          </div>
        )}

        {/* ── Success ── */}
        {stage === "success" && (
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 size={36} className="text-emerald-500" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Email verified!
            </h2>
            <p className="text-sm text-slate-500">
              Taking you to your dashboard…
            </p>
            <Loader2
              size={20}
              className="animate-spin text-indigo-400 mx-auto"
            />
          </div>
        )}

        {/* ── Error ── */}
        {stage === "error" && (
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto">
              <XCircle size={36} className="text-red-500" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Verification failed
            </h2>
            <p className="text-sm text-slate-500">{errorMsg}</p>
            <p className="text-sm text-slate-500">
              The link may have expired. Request a new one below.
            </p>
            {email && (
              <Button
                className="w-full"
                icon={
                  resending ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <RefreshCw size={16} />
                  )
                }
                onClick={handleResend}
                disabled={resending || resent}
              >
                {resent
                  ? "Email sent!"
                  : resending
                    ? "Sending…"
                    : "Resend verification email"}
              </Button>
            )}
            <p className="text-sm text-slate-400">
              <Link
                to="/login"
                className="text-indigo-600 hover:underline font-medium"
              >
                Back to Login
              </Link>
            </p>
          </div>
        )}

        {/* ── Waiting (no token — just registered) ── */}
        {stage === "waiting" && (
          <div className="space-y-6">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto">
                <Mail size={32} className="text-indigo-500" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                Check your email
              </h2>
              <p className="text-sm text-slate-500">
                We sent a verification link to{" "}
                {email ? (
                  <strong className="text-slate-700">{email}</strong>
                ) : (
                  "your email address"
                )}
                . Click it to activate your account.
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 space-y-1">
              <p className="font-semibold">Didn't receive it?</p>
              <ul className="list-disc list-inside space-y-0.5 text-amber-700">
                <li>Check your spam / junk folder</li>
                <li>Make sure the email address is correct</li>
                <li>The link expires after 24 hours</li>
              </ul>
            </div>

            {email &&
              (resent ? (
                <div className="flex items-center gap-2 justify-center text-emerald-600 text-sm font-medium">
                  <CheckCircle2 size={16} />
                  Verification email resent!
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="w-full"
                  icon={
                    resending ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <RefreshCw size={16} />
                    )
                  }
                  onClick={handleResend}
                  disabled={resending}
                >
                  {resending ? "Sending…" : "Resend verification email"}
                </Button>
              ))}

            <p className="text-center text-sm text-slate-500">
              Already verified?{" "}
              <Link
                to="/login"
                className="font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Sign In
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
