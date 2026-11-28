import { getApiErrorDetails } from "../../utils/apiErrors";
import { useState, useEffect, startTransition } from "react";
import {
  Save,
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  Percent,
  Bell,
  Lock,
  Palette,
  Plus,
  Edit2,
  CheckCircle,
  User,
  Eye,
  EyeOff,
  ToggleLeft,
  ToggleRight,
  Warehouse,
  ShoppingBag,
  Check,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { Input, Select } from "../../components/ui/Input";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../hooks/useToast";
import { getInitials, applyTheme } from "../../utils/helpers";
import {
  useLocations,
  useCreateLocation,
  useUpdateLocation,
  useUpdateProfile,
  useChangePassword,
  useSettings,
  useUpdateSetting,
} from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { useAuthStore } from "../../store/authStore";
import type { Location, LocationType } from "../../types";
import { INDUSTRY_PROFILES } from "../../utils/industries";
import { getIndustryProfile } from "../../utils/industries";
import { useIndustry } from "../../hooks/useIndustry";

const TABS = [
  "Profile",
  "General",
  "Locations",
  "Security",
  "Notifications",
  "Appearance",
];

const THEMES = [
  { name: "Indigo", hex: "#6366f1", tw: "indigo" },
  { name: "Emerald", hex: "#10b981", tw: "emerald" },
  { name: "Rose", hex: "#f43f5e", tw: "rose" },
  { name: "Amber", hex: "#f59e0b", tw: "amber" },
  { name: "Violet", hex: "#8b5cf6", tw: "violet" },
  { name: "Sky", hex: "#0ea5e9", tw: "sky" },
];

const DENSITIES = ["Compact", "Default", "Comfortable"] as const;

function SaveToast({ show }: { show: boolean }) {
  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white rounded-xl shadow-xl transition-all duration-300 ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"}`}
    >
      <CheckCircle size={16} className="text-emerald-400" />
      <span className="text-sm font-medium">Changes saved successfully</span>
    </div>
  );
}

function Toggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={`w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-400 ${value ? "bg-indigo-600" : "bg-slate-200"}`}
    >
      <div
        className={`w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200 mt-0.5 ${value ? "translate-x-5 ml-0.5" : "translate-x-0.5"}`}
      />
    </button>
  );
}

const EMPTY_LOC = {
  name: "",
  type: "shop" as LocationType,
  address: "",
  manager: "",
};

export default function Settings() {
  const industry = useIndustry();
  const { user: currentUser } = useAuth();
  const authToken = useAuthStore((s) => s.token);
  const setAuthInStore = useAuthStore((s) => s.setAuth);
  const { data: apiLocations = [] } = useLocations();
  const createLocMut = useCreateLocation();
  const updateLocMut = useUpdateLocation();
  const updateProfileMut = useUpdateProfile();
  const changePasswordMut = useChangePassword();
  const { data: settingsData } = useSettings();
  const updateSettingMut = useUpdateSetting();

  const [tab, setTab] = useState("Profile");
  const toastNotify = useToast();
  const [savedToast, setSavedToast] = useState(false);
  const [saving, setSaving] = useState(false);

  // Profile
  const [profile, setProfile] = useState({
    name: currentUser?.name ?? "",
    email: currentUser?.email ?? "",
    phone: currentUser?.phone ?? "",
    role: currentUser?.role ?? "",
  });

  // General
  const [general, setGeneral] = useState({
    industry: "general_retail",
    name: "",
    address: "",
    phone: "",
    email: "",
    website: "",
    currency: "USD",
    taxRate: "0",
    invoicePrefix: "INV",
    lowStockThreshold: "10",
  });
  const configuredIndustry = getIndustryProfile(general.industry);

  // Locations — backed by API
  const [locModal, setLocModal] = useState(false);
  const [editLoc, setEditLoc] = useState<Location | null>(null);
  const [locForm, setLocForm] = useState({ ...EMPTY_LOC });
  const [savingLoc, setSavingLoc] = useState(false);
  const [toggleLocId, setToggleLocId] = useState<string | null>(null);

  // Security
  const [showPwd, setShowPwd] = useState({
    current: false,
    newPwd: false,
    confirm: false,
  });
  const [password, setPassword] = useState({
    current: "",
    newPwd: "",
    confirm: "",
  });
  const [pwdErrors, setPwdErrors] = useState({
    current: "",
    newPwd: "",
    confirm: "",
  });
  const [pwdSuccess, setPwdSuccess] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState({
    lowStock: true,
    expiry: true,
    pendingTransfers: true,
    newOrders: false,
    dailySummary: true,
    salesReport: false,
    expiryDays: "30",
  });

  // Appearance
  const [theme, setTheme] = useState("Indigo");
  const [density, setDensity] = useState<(typeof DENSITIES)[number]>("Default");

  // Security preferences (session & access)
  const [securityPrefs, setSecurityPrefs] = useState({
    autoLock: false,
    pinLarge: false,
  });

  // Sync state when API settings load
  useEffect(() => {
    if (!settingsData) return;
    startTransition(() => {
      if (settingsData.general) {
        setGeneral((prev) => ({ ...prev, ...settingsData.general }));
      }
      if (settingsData.notifications) {
        setNotifications((prev) => ({
          ...prev,
          ...settingsData.notifications,
        }));
      }
      if (settingsData.appearance) {
        const a = settingsData.appearance;
        if (typeof a.theme === "string") {
          setTheme(a.theme);
          applyTheme(a.theme);
        }
        if (
          typeof a.density === "string" &&
          DENSITIES.includes(a.density as (typeof DENSITIES)[number])
        ) {
          setDensity(a.density as (typeof DENSITIES)[number]);
        }
      }
      if (settingsData.security) {
        setSecurityPrefs((prev) => ({
          ...prev,
          ...settingsData.security,
        }));
      }
    });
  }, [settingsData]);

  const showToast = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2800);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (tab === "Profile") {
        const updatedUser = await updateProfileMut.mutateAsync({
          name: profile.name,
          phone: profile.phone || undefined,
        });
        if (authToken) setAuthInStore(authToken, updatedUser);
      } else if (tab === "General") {
        await updateSettingMut.mutateAsync({
          key: "general",
          value: general as unknown as Record<string, unknown>,
        });
      } else if (tab === "Notifications") {
        await updateSettingMut.mutateAsync({
          key: "notifications",
          value: notifications as unknown as Record<string, unknown>,
        });
      } else if (tab === "Appearance") {
        await updateSettingMut.mutateAsync({
          key: "appearance",
          value: { theme, density },
        });
      }
      showToast();
    } catch (err) {
      const msg =
        getApiErrorDetails(err).message ?? "Failed to save. Please try again.";
      toastNotify.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const openAddLoc = () => {
    setEditLoc(null);
    setLocForm({ ...EMPTY_LOC });
    setLocModal(true);
  };

  const openEditLoc = (loc: Location) => {
    setEditLoc(loc);
    setLocForm({
      name: loc.name,
      type: loc.type,
      address: loc.address ?? "",
      manager: loc.manager ?? "",
    });
    setLocModal(true);
  };

  const handleSaveLoc = async () => {
    if (!locForm.name.trim()) return;
    setSavingLoc(true);
    if (editLoc) {
      await updateLocMut.mutateAsync({ id: editLoc.id, ...locForm });
    } else {
      await createLocMut.mutateAsync(locForm);
    }
    setSavingLoc(false);
    setLocModal(false);
    showToast();
  };

  const handleToggleLoc = async (id: string) => {
    const loc = (apiLocations as Location[]).find((l) => l.id === id);
    if (!loc) return;
    await updateLocMut.mutateAsync({ id, isActive: !loc.isActive });
    setToggleLocId(null);
  };

  const validatePassword = () => {
    const errors = { current: "", newPwd: "", confirm: "" };
    let valid = true;
    if (!password.current) {
      errors.current = "Current password is required";
      valid = false;
    }
    if (password.newPwd.length < 8) {
      errors.newPwd = "Password must be at least 8 characters";
      valid = false;
    }
    if (password.newPwd !== password.confirm) {
      errors.confirm = "Passwords do not match";
      valid = false;
    }
    setPwdErrors(errors);
    return valid;
  };

  const handleChangePassword = async () => {
    if (!validatePassword()) return;
    setSaving(true);
    try {
      await changePasswordMut.mutateAsync({
        current_password: password.current,
        password: password.newPwd,
        password_confirmation: password.confirm,
      });
      setPassword({ current: "", newPwd: "", confirm: "" });
      setPwdErrors({ current: "", newPwd: "", confirm: "" });
      setPwdSuccess(true);
      setTimeout(() => setPwdSuccess(false), 3000);
    } catch (err) {
      const errorDetails = getApiErrorDetails(err);
      const apiErrors = errorDetails.errors;
      if (apiErrors?.current_password) {
        setPwdErrors((e) => ({ ...e, current: apiErrors.current_password[0] }));
      } else {
        const msg =
          getApiErrorDetails(err).message ?? "Failed to update password.";
        toastNotify.error(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const pwdStrength = (() => {
    const p = password.newPwd;
    if (!p) return 0;
    let s = 0;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  })();

  const ROLE_LABELS: Record<string, string> = {
    super_admin: "Super Admin",
    administrator: "Administrator",
    cashier: "Cashier",
    store_keeper: "Store Keeper",
  };

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <SaveToast show={savedToast} />

      <div>
        <h2 className="text-xl font-bold text-slate-900">Settings</h2>
        <p className="text-sm text-slate-500">
          Configure your {industry.name.toLowerCase()} workspace preferences
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-white border border-slate-200 rounded-xl p-1 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === t ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* ── Profile ── */}
      {tab === "Profile" && (
        <Card>
          <div className="flex items-center gap-5 mb-6 pb-5 border-b border-slate-100">
            <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center shrink-0">
              <span className="text-white text-xl font-bold">
                {getInitials(profile.name)}
              </span>
            </div>
            <div>
              <p className="font-bold text-slate-900 text-lg">{profile.name}</p>
              <p className="text-sm text-slate-500">{profile.email}</p>
              <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold capitalize">
                {ROLE_LABELS[profile.role] ?? profile.role}
              </span>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 max-w-xl">
            <div className="col-span-full">
              <Input
                label="Full Name"
                value={profile.name}
                onChange={(e) =>
                  setProfile({ ...profile, name: e.target.value })
                }
                leftIcon={<User size={15} />}
                placeholder="Your full name"
              />
            </div>
            <Input
              label="Email Address"
              type="email"
              value={profile.email}
              onChange={(e) =>
                setProfile({ ...profile, email: e.target.value })
              }
              leftIcon={<Mail size={15} />}
              placeholder="you@pharmaplus.ng"
            />
            <Input
              label="Phone Number"
              type="tel"
              value={profile.phone}
              onChange={(e) =>
                setProfile({ ...profile, phone: e.target.value })
              }
              leftIcon={<Phone size={15} />}
              placeholder="+234 800 000 0000"
            />
            <Select
              label="Role"
              value={profile.role}
              disabled
              options={[
                { value: "super_admin", label: "Super Admin" },
                { value: "administrator", label: "Administrator" },
                { value: "cashier", label: "Cashier" },
                { value: "store_keeper", label: "Store Keeper" },
              ]}
              onChange={() => {}}
            />
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
            <Button
              icon={<Save size={16} />}
              onClick={handleSave}
              loading={saving}
            >
              Save Profile
            </Button>
          </div>
        </Card>
      )}

      {/* ── General ── */}
      {tab === "General" && (
        <div className="flex flex-col gap-4">
          <Card>
            <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
                <Building2 size={18} className="text-indigo-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">
                  Business Information
                </p>
                <p className="text-xs text-slate-500">
                  Your business profile and public details
                </p>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="col-span-full">
                <Select
                  label="Industry"
                  value={general.industry}
                  onChange={(event) =>
                    setGeneral({ ...general, industry: event.target.value })
                  }
                  options={INDUSTRY_PROFILES.map(({ id, name }) => ({ value: id, label: name }))}
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  This updates your product categories, inventory fields and workspace labels.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {configuredIndustry.tracksExpiry && <Badge variant="warning">Expiry tracking</Badge>}
                  {configuredIndustry.tracksSerials && <Badge variant="info">Serial & warranty tracking</Badge>}
                  {configuredIndustry.supportsVariants && <Badge variant="purple">Product variants</Badge>}
                  {configuredIndustry.hasServiceDesk && <Badge variant="success">Repair tickets</Badge>}
                  {configuredIndustry.hasPrescription && <Badge variant="danger">Prescription details</Badge>}
                </div>
              </div>
              <div className="col-span-full">
                <Input
                  label="Business Name"
                  value={general.name}
                  onChange={(e) =>
                    setGeneral({ ...general, name: e.target.value })
                  }
                  leftIcon={<Building2 size={15} />}
                />
              </div>
              <Input
                label="Phone"
                type="tel"
                value={general.phone}
                onChange={(e) =>
                  setGeneral({ ...general, phone: e.target.value })
                }
                leftIcon={<Phone size={15} />}
              />
              <Input
                label="Email"
                type="email"
                value={general.email}
                onChange={(e) =>
                  setGeneral({ ...general, email: e.target.value })
                }
                leftIcon={<Mail size={15} />}
              />
              <div className="col-span-full">
                <Input
                  label="Address"
                  value={general.address}
                  onChange={(e) =>
                    setGeneral({ ...general, address: e.target.value })
                  }
                  leftIcon={<MapPin size={15} />}
                />
              </div>
              <Input
                label="Website"
                value={general.website}
                onChange={(e) =>
                  setGeneral({ ...general, website: e.target.value })
                }
                leftIcon={<Globe size={15} />}
              />
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
                <Percent size={18} className="text-amber-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">
                  Financial & Inventory
                </p>
                <p className="text-xs text-slate-500">
                  Currency, taxes and stock settings
                </p>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Select
                label="Currency"
                value={general.currency}
                onChange={(e) =>
                  setGeneral({ ...general, currency: e.target.value })
                }
                options={[
                  { value: "NGN", label: "Nigerian Naira (₦)" },
                  { value: "USD", label: "US Dollar ($)" },
                  { value: "GBP", label: "British Pound (£)" },
                  { value: "EUR", label: "Euro (€)" },
                ]}
              />
              <Input
                label="Tax Rate (%)"
                type="number"
                value={general.taxRate}
                onChange={(e) =>
                  setGeneral({ ...general, taxRate: e.target.value })
                }
                leftIcon={<Percent size={15} />}
                placeholder="0"
              />
              <Input
                label="Invoice Prefix"
                value={general.invoicePrefix}
                onChange={(e) =>
                  setGeneral({ ...general, invoicePrefix: e.target.value })
                }
                placeholder="INV"
                hint="e.g. INV-2026-001"
              />
              <Input
                label="Low Stock Threshold"
                type="number"
                value={general.lowStockThreshold}
                onChange={(e) =>
                  setGeneral({ ...general, lowStockThreshold: e.target.value })
                }
                hint="Warn when qty falls below this number"
              />
            </div>
          </Card>

          <div className="flex justify-end">
            <Button
              icon={<Save size={16} />}
              onClick={handleSave}
              loading={saving}
            >
              Save Changes
            </Button>
          </div>
        </div>
      )}

      {/* ── Locations ── */}
      {tab === "Locations" && (
        <>
          <Card padding="none">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div>
                <p className="font-semibold text-slate-900">
                  Locations & Branches
                </p>
                <p className="text-xs text-slate-500">
                  {
                    (apiLocations as Location[]).filter((l) => l.isActive)
                      .length
                  }{" "}
                  active · {(apiLocations as Location[]).length} total
                </p>
              </div>
              <Button icon={<Plus size={15} />} size="sm" onClick={openAddLoc}>
                Add Location
              </Button>
            </div>
            <div className="divide-y divide-slate-50">
              {(apiLocations as Location[]).map((loc) => (
                <div
                  key={loc.id}
                  className={`flex items-center gap-4 px-5 py-4 group transition-colors ${loc.isActive ? "hover:bg-slate-50" : "bg-slate-50/60 opacity-60"}`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${loc.type === "warehouse" ? "bg-indigo-50" : "bg-emerald-50"}`}
                  >
                    {loc.type === "warehouse" ? (
                      <Warehouse size={16} className="text-indigo-600" />
                    ) : (
                      <ShoppingBag size={16} className="text-emerald-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {loc.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {loc.address ?? "—"}
                      {loc.manager ? ` · ${loc.manager}` : ""}
                    </p>
                  </div>
                  <Badge
                    variant={loc.type === "warehouse" ? "info" : "success"}
                    className="capitalize shrink-0"
                  >
                    {loc.type}
                  </Badge>
                  <Badge
                    variant={loc.isActive ? "success" : "default"}
                    className="shrink-0"
                  >
                    {loc.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => openEditLoc(loc)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={() => setToggleLocId(loc.id)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      {loc.isActive ? (
                        <ToggleRight size={16} className="text-emerald-500" />
                      ) : (
                        <ToggleLeft size={16} />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Add/Edit Location Modal */}
          <Modal
            isOpen={locModal}
            onClose={() => setLocModal(false)}
            title={editLoc ? "Edit Location" : "Add Location"}
            size="sm"
            footer={
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setLocModal(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveLoc} loading={savingLoc}>
                  {editLoc ? "Save Changes" : "Add Location"}
                </Button>
              </div>
            }
          >
            <div className="flex flex-col gap-4">
              <Input
                label="Location Name *"
                value={locForm.name}
                onChange={(e) =>
                  setLocForm({ ...locForm, name: e.target.value })
                }
                placeholder="e.g. Shop 3, Warehouse D"
              />
              <Select
                label="Type *"
                value={locForm.type}
                onChange={(e) =>
                  setLocForm({
                    ...locForm,
                    type: e.target.value as LocationType,
                  })
                }
                options={[
                  { value: "shop", label: "Shop / Retail" },
                  { value: "warehouse", label: "Warehouse" },
                ]}
              />
              <Input
                label="Address"
                value={locForm.address}
                onChange={(e) =>
                  setLocForm({ ...locForm, address: e.target.value })
                }
                leftIcon={<MapPin size={15} />}
                placeholder="Street, City"
              />
              <Input
                label="Manager"
                value={locForm.manager}
                onChange={(e) =>
                  setLocForm({ ...locForm, manager: e.target.value })
                }
                leftIcon={<User size={15} />}
                placeholder="Manager's name"
              />
            </div>
          </Modal>

          {/* Toggle Active Confirm */}
          <ConfirmDialog
            isOpen={!!toggleLocId}
            onClose={() => setToggleLocId(null)}
            onConfirm={() => toggleLocId && handleToggleLoc(toggleLocId)}
            title="Change Location Status"
            message={`Are you sure you want to ${(apiLocations as Location[]).find((l) => l.id === toggleLocId)?.isActive ? "deactivate" : "activate"} this location?`}
            confirmLabel={
              (apiLocations as Location[]).find((l) => l.id === toggleLocId)
                ?.isActive
                ? "Deactivate"
                : "Activate"
            }
            variant={
              (apiLocations as Location[]).find((l) => l.id === toggleLocId)
                ?.isActive
                ? "danger"
                : "warning"
            }
          />
        </>
      )}

      {/* ── Security ── */}
      {tab === "Security" && (
        <div className="flex flex-col gap-4">
          <Card>
            <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
                <Lock size={18} className="text-red-500" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">Change Password</p>
                <p className="text-xs text-slate-500">
                  Use a strong password with letters, numbers and symbols
                </p>
              </div>
            </div>

            {pwdSuccess && (
              <div className="mb-4 flex items-center gap-2 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm">
                <CheckCircle size={15} /> Password updated successfully
              </div>
            )}

            <div className="flex flex-col gap-4 max-w-md">
              <Input
                label="Current Password"
                type={showPwd.current ? "text" : "password"}
                value={password.current}
                error={pwdErrors.current}
                onChange={(e) =>
                  setPassword({ ...password, current: e.target.value })
                }
                leftIcon={<Lock size={15} />}
                rightElement={
                  <button
                    type="button"
                    onClick={() =>
                      setShowPwd((s) => ({ ...s, current: !s.current }))
                    }
                  >
                    {showPwd.current ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                }
              />
              <div>
                <Input
                  label="New Password"
                  type={showPwd.newPwd ? "text" : "password"}
                  value={password.newPwd}
                  error={pwdErrors.newPwd}
                  onChange={(e) =>
                    setPassword({ ...password, newPwd: e.target.value })
                  }
                  leftIcon={<Lock size={15} />}
                  rightElement={
                    <button
                      type="button"
                      onClick={() =>
                        setShowPwd((s) => ({ ...s, newPwd: !s.newPwd }))
                      }
                    >
                      {showPwd.newPwd ? (
                        <EyeOff size={15} />
                      ) : (
                        <Eye size={15} />
                      )}
                    </button>
                  }
                />
                {password.newPwd && (
                  <div className="mt-2 flex gap-1.5 items-center">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${i <= pwdStrength ? (pwdStrength <= 1 ? "bg-red-400" : pwdStrength <= 2 ? "bg-amber-400" : pwdStrength <= 3 ? "bg-yellow-400" : "bg-emerald-500") : "bg-slate-200"}`}
                      />
                    ))}
                    <span className="text-xs text-slate-500 ml-1">
                      {["", "Weak", "Fair", "Good", "Strong"][pwdStrength]}
                    </span>
                  </div>
                )}
              </div>
              <Input
                label="Confirm New Password"
                type={showPwd.confirm ? "text" : "password"}
                value={password.confirm}
                error={pwdErrors.confirm}
                onChange={(e) =>
                  setPassword({ ...password, confirm: e.target.value })
                }
                leftIcon={<Lock size={15} />}
                rightElement={
                  <button
                    type="button"
                    onClick={() =>
                      setShowPwd((s) => ({ ...s, confirm: !s.confirm }))
                    }
                  >
                    {showPwd.confirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                }
              />
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-start">
              <Button
                icon={<Save size={16} />}
                onClick={handleChangePassword}
                loading={saving}
              >
                Update Password
              </Button>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
                <Lock size={18} className="text-amber-600" />
              </div>
              <p className="font-semibold text-slate-900">Session & Access</p>
            </div>
            <div className="flex flex-col gap-3 max-w-md">
              {[
                {
                  label: "Auto-lock after inactivity",
                  desc: "Lock session after 30 minutes of inactivity",
                  key: "autoLock" as const,
                },
                {
                  label: "Require PIN for large transactions",
                  desc: "Ask for PIN on transactions above ₦100,000",
                  key: "pinLarge" as const,
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between p-4 bg-slate-50 rounded-xl"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                  <Toggle
                    value={securityPrefs[item.key]}
                    onChange={(v) =>
                      setSecurityPrefs((s) => ({ ...s, [item.key]: v }))
                    }
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 flex justify-end">
              <Button
                icon={<Save size={16} />}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await updateSettingMut.mutateAsync({
                      key: "security",
                      value: securityPrefs as unknown as Record<
                        string,
                        unknown
                      >,
                    });
                    showToast();
                  } catch {
                    toastNotify.error("Failed to save security preferences.");
                  } finally {
                    setSaving(false);
                  }
                }}
                loading={saving}
              >
                Save Preferences
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* ── Notifications ── */}
      {tab === "Notifications" && (
        <Card>
          <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <Bell size={18} className="text-blue-600" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">Alert Preferences</p>
              <p className="text-xs text-slate-500">
                Choose what notifications you receive
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-3 max-w-lg">
            {[
              {
                key: "lowStock",
                label: "Low Stock Alerts",
                desc: "Notify when a product falls below the reorder level",
              },
              {
                key: "expiry",
                label: "Expiry Warnings",
                desc: `Notify ${notifications.expiryDays} days before product expiration`,
              },
              {
                key: "pendingTransfers",
                label: "Pending Transfers",
                desc: "Notify when a stock transfer awaits your approval",
              },
              {
                key: "newOrders",
                label: "New Purchase Orders",
                desc: "Notify when a new PO is created by any user",
              },
              {
                key: "dailySummary",
                label: "Daily Summary Report",
                desc: "Receive a digest of daily sales and performance",
              },
              {
                key: "salesReport",
                label: "Weekly Sales Report",
                desc: "Receive a weekly sales breakdown every Monday",
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {item.label}
                  </p>
                  <p className="text-xs text-slate-500">{item.desc}</p>
                </div>
                <Toggle
                  value={
                    notifications[
                      item.key as keyof typeof notifications
                    ] as boolean
                  }
                  onChange={(v) =>
                    setNotifications((n) => ({ ...n, [item.key]: v }))
                  }
                />
              </div>
            ))}
            <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-900">
                  Expiry Warning Days
                </p>
                <p className="text-xs text-slate-500">
                  Days before expiry to trigger alert
                </p>
              </div>
              <input
                type="number"
                min="1"
                max="365"
                value={notifications.expiryDays}
                onChange={(e) =>
                  setNotifications((n) => ({
                    ...n,
                    expiryDays: e.target.value,
                  }))
                }
                className="w-20 h-9 rounded-xl border border-slate-200 text-center text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500"
              />
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
            <Button
              icon={<Save size={16} />}
              onClick={handleSave}
              loading={saving}
            >
              Save Preferences
            </Button>
          </div>
        </Card>
      )}

      {/* ── Appearance ── */}
      {tab === "Appearance" && (
        <div className="flex flex-col gap-4">
          <Card>
            <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 bg-violet-50 rounded-xl flex items-center justify-center">
                <Palette size={18} className="text-violet-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">Theme Colour</p>
                <p className="text-xs text-slate-500">
                  Choose your primary accent colour
                </p>
              </div>
            </div>
            <div className="flex gap-4 flex-wrap">
              {THEMES.map((c) => (
                <button
                  key={c.name}
                  onClick={() => {
                    setTheme(c.name);
                    applyTheme(c.name);
                  }}
                  className="flex flex-col items-center gap-2 group"
                >
                  <div
                    className={`relative w-12 h-12 rounded-2xl shadow-sm ring-2 transition-all duration-150 ${theme === c.name ? "ring-offset-2" : "ring-transparent"}`}
                    style={{
                      backgroundColor: c.hex,
                      outline: theme === c.name ? `3px solid ${c.hex}` : "none",
                      outlineOffset: "2px",
                    }}
                  >
                    {theme === c.name && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Check size={18} className="text-white drop-shadow" />
                      </div>
                    )}
                  </div>
                  <span
                    className={`text-xs font-medium transition-colors ${theme === c.name ? "text-slate-900" : "text-slate-500"}`}
                  >
                    {c.name}
                  </span>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <p className="font-semibold text-slate-900 mb-4">Display Density</p>
            <div className="flex gap-3 flex-wrap">
              {DENSITIES.map((d) => (
                <button
                  key={d}
                  onClick={() => setDensity(d)}
                  className={`flex-1 min-w-[120px] p-4 rounded-xl border-2 text-left transition-all ${density === d ? "border-indigo-600 bg-indigo-50" : "border-slate-200 hover:border-slate-300 bg-white"}`}
                >
                  <div
                    className={`flex gap-1.5 mb-2 ${d === "Compact" ? "gap-0.5" : d === "Comfortable" ? "gap-3" : "gap-2"}`}
                  >
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className={`h-1.5 flex-1 rounded-full ${density === d ? "bg-indigo-400" : "bg-slate-200"}`}
                      />
                    ))}
                  </div>
                  <p
                    className={`text-sm font-medium ${density === d ? "text-indigo-700" : "text-slate-700"}`}
                  >
                    {d}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {d === "Compact"
                      ? "More content, tighter spacing"
                      : d === "Default"
                        ? "Balanced spacing and readability"
                        : "More breathing room between items"}
                  </p>
                </button>
              ))}
            </div>
          </Card>

          <div className="flex justify-end">
            <Button
              icon={<Save size={16} />}
              onClick={handleSave}
              loading={saving}
            >
              Apply Changes
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
