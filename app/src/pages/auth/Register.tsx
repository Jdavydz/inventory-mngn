import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Mail, Lock, User, ArrowLeft } from "lucide-react";
import logo from "../../assets/logo.png";
import { Button } from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import api from "../../lib/api";
import { GoogleSignInButton } from "../../components/auth/GoogleSignInButton";
import { INDUSTRY_PROFILES } from "../../utils/industries";

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [industry, setIndustry] = useState("general_retail");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [agreed, setAgreed] = useState(false);

  const update = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (!agreed) {
      setError("Please agree to the terms of service");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/register", {
        name: form.name,
        email: form.email,
        password: form.password,
        password_confirmation: form.confirmPassword,
        industry,
      });
      // Registration always requires email verification; 201 or 409 both redirect
      navigate(
        `/verify-email?email=${encodeURIComponent(data.email ?? form.email)}`,
      );
    } catch (err: unknown) {
      setLoading(false);
      const e = err as {
        response?: {
          status?: number;
          data?: {
            message?: string;
            errors?: Record<string, string[]>;
            needs_verification?: boolean;
            email?: string;
          };
        };
      };
      if (e.response?.data?.needs_verification) {
        navigate(
          `/verify-email?email=${encodeURIComponent(e.response.data.email ?? form.email)}`,
        );
        return;
      }
      const msg =
        e.response?.data?.message ??
        Object.values(e.response?.data?.errors ?? {})[0] ??
        "Registration failed";
      setError(Array.isArray(msg) ? msg[0] : msg);
    }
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
            <img src={logo} alt="" className="h-12" />
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-8">
            <div className="mb-7">
              <h2 className="text-2xl font-bold text-slate-900">
                Create Account
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Fill in your details to get started!
              </p>
            </div>

            <GoogleSignInButton mode="signup" industry={industry} />
            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-100" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-3 text-xs text-slate-400">Or create an account with email</span>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-100 text-sm text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Select
                label="Business Industry"
                value={industry}
                onChange={(event) => setIndustry(event.target.value)}
                options={INDUSTRY_PROFILES.map(({ id, name }) => ({ value: id, label: name }))}
              />
              <Input
                label="Full Name"
                type="text"
                placeholder="John Doe"
                value={form.name}
                onChange={update("name")}
                leftIcon={<User size={16} />}
                required
              />
              <Input
                label="Email"
                type="email"
                placeholder="info@gmail.com"
                value={form.email}
                onChange={update("email")}
                leftIcon={<Mail size={16} />}
                required
              />
              <Input
                label="Password"
                type={showPassword ? "text" : "password"}
                placeholder="Min. 8 characters"
                value={form.password}
                onChange={update("password")}
                leftIcon={<Lock size={16} />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                }
                required
              />
              <Input
                label="Confirm Password"
                type={showPassword ? "text" : "password"}
                placeholder="Repeat password"
                value={form.confirmPassword}
                onChange={update("confirmPassword")}
                leftIcon={<Lock size={16} />}
                required
              />

              {/* Password strength */}
              {form.password && (
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-1 flex-1 rounded-full transition-colors ${
                        form.password.length >= level * 2
                          ? level <= 2
                            ? "bg-red-400"
                            : level === 3
                              ? "bg-amber-400"
                              : "bg-emerald-500"
                          : "bg-slate-100"
                      }`}
                    />
                  ))}
                </div>
              )}

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600"
                />
                <span className="text-sm text-slate-600">
                  I agree to the{" "}
                  <a href="#" className="text-indigo-600 hover:underline">
                    Terms of Service
                  </a>{" "}
                  and{" "}
                  <a href="#" className="text-indigo-600 hover:underline">
                    Privacy Policy
                  </a>
                </span>
              </label>

              <Button
                type="submit"
                size="lg"
                loading={loading}
                className="w-full mt-1 rounded-xl"
              >
                Create Account
              </Button>
            </form>

            <p className="text-center text-sm text-slate-500 mt-6">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-indigo-600 hover:text-indigo-700 transition-colors"
              >
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
