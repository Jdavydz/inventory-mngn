import { getApiErrorDetails } from "../../utils/apiErrors";
import { useState } from "react";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  UserCheck,
  UserX,
  UserPlus,
  Copy,
  Check,
  Mail,
  Download,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { Input } from "../../components/ui/Input";
import { Combobox } from "../../components/ui/Combobox";
import { Drawer } from "../../components/ui/Drawer";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Pagination } from "../../components/ui/Table";
import { getInitials, downloadCSV } from "../../utils/helpers";
import {
  usePagedApiList,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useCreateInvitation,
  usePendingInvitations,
  useLocations,
} from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { usePermissions } from "../../hooks/usePermissions";
import type {
  User,
  UserRole,
  PermissionModule,
  PermissionAction,
  UserPermissions,
} from "../../types";

const ROLES: UserRole[] = [
  "super_admin",
  "administrator",
  "cashier",
  "store_keeper",
];
const roleColor: Record<UserRole, string> = {
  super_admin: "danger",
  administrator: "warning",
  cashier: "info",
  store_keeper: "success",
} as const;

const EMPTY = {
  name: "",
  email: "",
  phone: "",
  role: "cashier" as UserRole,
  location: "",
  locationId: "",
  password: "",
  permissions: {} as UserPermissions,
};

const PERMISSION_MODULES: PermissionModule[] = [
  "inventory",
  "sales",
  "purchases",
  "transfers",
  "customers",
  "suppliers",
  "cash",
  "expenses",
  "reports",
  "users",
  "settings",
];
const PERMISSION_ACTIONS: PermissionAction[] = [
  "view",
  "add",
  "edit",
  "delete",
];

const INVITE_ROLES: UserRole[] = ["administrator", "cashier", "store_keeper"];

const EMPTY_INVITE = { email: "", name: "", role: "cashier" as UserRole };

export default function Users() {
  const { can } = usePermissions();
  const { data: locationsList = [] } = useLocations();
  const createMut = useCreateUser();
  const updateMut = useUpdateUser();
  const deleteMut = useDeleteUser();
  const createInviteMut = useCreateInvitation();
  const { data: pendingInvites = [] } = usePendingInvitations();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const debouncedSearch = useDebounce(search, 400);

  const apiParams: Record<string, unknown> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(roleFilter !== "all" && { role: roleFilter }),
    page,
    per_page: pageSize,
  };

  const { data: usersPage, isLoading } = usePagedApiList<User>("/users", "users-page", apiParams);
  const users = usersPage?.items ?? [];
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<User | null>(null);
  const [detailItem, setDetailItem] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });

  // Invite state
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({ ...EMPTY_INVITE });
  const [inviteError, setInviteError] = useState("");
  const [inviteResult, setInviteResult] = useState<{
    url: string;
    email: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [showPendingInvites, setShowPendingInvites] = useState(false);

  if (isLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading users…
      </div>
    );

  const filtered = users;

  function handleExport() {
    downloadCSV(
      "users",
      filtered.map((u) => ({
        Name: u.name,
        Email: u.email,
        Role: u.role,
        Phone: u.phone ?? "",
        Active: u.isActive ? "Yes" : "No",
      })),
    );
  }

  const openAdd = () => {
    setEditItem(null);
    setForm({ ...EMPTY });
    setShowModal(true);
  };
  const openEdit = (u: User) => {
    setEditItem(u);
    setForm({
      name: u.name,
      email: u.email,
      phone: u.phone ?? "",
      role: u.role,
      location: "",
      locationId: u.locationId ? String(u.locationId) : "",
      password: "",
      permissions: (u.permissions ?? {}) as UserPermissions,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        role: form.role,
        password: form.password || undefined,
        location_id: form.locationId || undefined,
        permissions: Object.keys(form.permissions).length
          ? form.permissions
          : undefined,
      };
      if (editItem) {
        await updateMut.mutateAsync({ id: editItem.id, ...payload });
        if (detailItem?.id === editItem.id)
          setDetailItem({ ...editItem, ...form } as User);
      } else {
        await createMut.mutateAsync(payload);
      }
      setShowModal(false);
      setEditItem(null);
      setForm({ ...EMPTY });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (id: string) => {
    const u = (users as User[]).find((u) => u.id === id);
    if (!u) return;
    await updateMut.mutateAsync({ id, isActive: !u.isActive });
    if (detailItem?.id === id)
      setDetailItem({ ...detailItem, isActive: !detailItem.isActive });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await deleteMut.mutateAsync(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);
  };

  const openInvite = () => {
    setInviteForm({ ...EMPTY_INVITE });
    setInviteError("");
    setInviteResult(null);
    setCopied(false);
    setShowInviteModal(true);
  };

  const handleSendInvite = async () => {
    setInviteError("");
    if (!inviteForm.email.trim()) {
      setInviteError("Email is required");
      return;
    }
    try {
      const data = await createInviteMut.mutateAsync({
        email: inviteForm.email.trim(),
        name: inviteForm.name.trim() || undefined,
        role: inviteForm.role,
      });
      setInviteResult({ url: data.invite_url, email: data.email });
    } catch (err) {
      const errorDetails = getApiErrorDetails(err);
      const msg =
        errorDetails.message ??
        Object.values(errorDetails.errors ?? {})[0]?.[0] ??
        "Failed to create invitation";
      setInviteError(Array.isArray(msg) ? msg[0] : msg);
    }
  };

  const handleCopyLink = () => {
    if (!inviteResult) return;
    navigator.clipboard.writeText(inviteResult.url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Users</h2>
          <p className="text-sm text-slate-500">
            Manage system users and roles
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            icon={<Download size={16} />}
            size="sm"
            onClick={handleExport}
          >
            Export
          </Button>
          <Button
            variant="outline"
            icon={<Mail size={16} />}
            onClick={() => setShowPendingInvites(true)}
          >
            Pending Invites
            {pendingInvites.length > 0 && (
              <span className="ml-1.5 bg-amber-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {pendingInvites.length}
              </span>
            )}
          </Button>
          <Button
            variant="outline"
            icon={<UserPlus size={16} />}
            onClick={openInvite}
            disabled={!can("users", "add")}
          >
            Invite User
          </Button>
          <Button
            icon={<Plus size={16} />}
            onClick={openAdd}
            disabled={!can("users", "add")}
          >
            Add User
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {([...ROLES] as UserRole[]).map((r) => (
          <div
            key={r}
            className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm"
          >
            <p className="text-lg font-bold text-slate-900">
              {usersPage?.summary[r] ?? 0}
            </p>
            <p className="text-xs text-slate-500 capitalize">
              {r.replace("_", " ")}
            </p>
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
            placeholder="Search users..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-3 h-9 rounded-xl bg-white border border-slate-200 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        {["all", ...ROLES].map((r) => (
          <button
            key={r}
            onClick={() => { setRoleFilter(r); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${roleFilter === r ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            {r === "all" ? "All" : r.replace("_", " ")}
          </button>
        ))}
      </div>

      <Pagination page={page} pageSize={pageSize} total={usersPage?.total ?? 0} onChange={setPage} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((u) => (
          <Card
            key={u.id}
            className="group hover:shadow-md transition-all cursor-pointer"
            onClick={() => setDetailItem(u)}
          >
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                {getInitials(u.name)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-900 truncate">{u.name}</p>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${u.isActive ? "bg-emerald-400" : "bg-slate-300"}`}
                  />
                </div>
                <p className="text-xs text-slate-500 truncate">{u.email}</p>
                <Badge
                  variant={
                    roleColor[u.role] as
                      | "default"
                      | "info"
                      | "success"
                      | "warning"
                      | "danger"
                  }
                  className="capitalize text-xs mt-1"
                >
                  {u.role.replace("_", " ")}
                </Badge>
              </div>
            </div>
            <div
              className="flex gap-1 mt-3 pt-3 border-t border-slate-50 opacity-0 group-hover:opacity-100 transition-all"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                size="sm"
                variant="ghost"
                icon={<Eye size={13} />}
                className="flex-1"
                onClick={() => setDetailItem(u)}
              >
                View
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Edit2 size={13} />}
                className="flex-1"
                onClick={() => openEdit(u)}
              >
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={
                  u.isActive ? <UserX size={13} /> : <UserCheck size={13} />
                }
                className="flex-1"
                onClick={() => toggleActive(u.id)}
              >
                {u.isActive ? "Disable" : "Enable"}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Drawer
        isOpen={!!detailItem}
        onClose={() => setDetailItem(null)}
        title={detailItem?.name ?? ""}
        subtitle={`${(detailItem?.role ?? "").replace("_", " ")}`}
        width="sm"
      >
        {detailItem && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 p-4 bg-indigo-50 rounded-xl">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-xl">
                {getInitials(detailItem.name)}
              </div>
              <div>
                <p className="font-bold text-slate-900">{detailItem.name}</p>
                <Badge
                  variant={
                    roleColor[detailItem.role] as
                      | "default"
                      | "info"
                      | "success"
                      | "warning"
                      | "danger"
                  }
                  className="capitalize text-xs mt-1"
                >
                  {detailItem.role.replace("_", " ")}
                </Badge>
                <p
                  className={`text-xs mt-1 font-medium ${detailItem.isActive ? "text-emerald-600" : "text-slate-400"}`}
                >
                  {detailItem.isActive ? "Active" : "Inactive"}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400">Email</p>
                <p className="text-sm font-semibold text-slate-900">
                  {detailItem.email}
                </p>
              </div>
              {detailItem.phone && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-400">Phone</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {detailItem.phone}
                  </p>
                </div>
              )}
              {detailItem.location && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-400">Location</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {String(detailItem.location)}
                  </p>
                </div>
              )}
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button
                variant="outline"
                className="flex-1"
                icon={<Edit2 size={14} />}
                onClick={() => {
                  setDetailItem(null);
                  openEdit(detailItem);
                }}
              >
                Edit
              </Button>
              <Button
                className="flex-1"
                icon={
                  detailItem.isActive ? (
                    <UserX size={14} />
                  ) : (
                    <UserCheck size={14} />
                  )
                }
                onClick={() => toggleActive(detailItem.id)}
              >
                {detailItem.isActive ? "Disable" : "Enable"}
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                icon={<Trash2 size={14} />}
                onClick={() => {
                  setDetailItem(null);
                  setDeleteTarget(detailItem);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditItem(null);
        }}
        title={editItem ? "Edit User" : "Add User"}
        size="md"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editItem ? "Save Changes" : "Add User"}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Full Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Full name"
          />
          <Input
            label="Email *"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="email@example.com"
          />
          <Input
            label="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+234..."
          />
          <Combobox
            label="Role *"
            value={form.role}
            onChange={(v) => setForm({ ...form, role: v as UserRole })}
            options={ROLES.map((r) => ({
              value: r,
              label: r
                .replace(/_/g, " ")
                .replace(/\b\w/g, (c) => c.toUpperCase()),
            }))}
            allowClear={false}
          />
          {form.role !== "super_admin" && form.role !== "administrator" && (
            <div className="col-span-full">
              <Combobox
                label="Assigned Location *"
                value={form.locationId}
                onChange={(v) => setForm({ ...form, locationId: v })}
                options={(locationsList ).map((loc) => ({
                  value: String(loc.id),
                  label: `${loc.name} (${loc.type})`,
                }))}
                placeholder="Search location…"
              />
              {locationsList.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">
                  No locations found. Create locations in Settings first.
                </p>
              )}
            </div>
          )}
          {form.role !== "super_admin" && form.role !== "administrator" && (
            <div className="col-span-full">
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Module Permissions
              </label>
              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-3 py-2 text-left text-slate-500 font-semibold">
                        Module
                      </th>
                      {PERMISSION_ACTIONS.map((a) => (
                        <th
                          key={a}
                          className="px-3 py-2 text-center text-slate-500 font-semibold capitalize"
                        >
                          {a}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {PERMISSION_MODULES.map((mod) => {
                      const actions = form.permissions[mod] ?? [];
                      const toggle = (action: PermissionAction) => {
                        let next = actions.includes(action)
                          ? actions.filter((a) => a !== action)
                          : [...actions, action];
                        // auto-add view when any non-view is added
                        if (
                          next.some((a) => a !== "view") &&
                          !next.includes("view")
                        ) {
                          next = ["view", ...next];
                        }
                        // remove view if no other action
                        const newPerms = {
                          ...form.permissions,
                          [mod]: next.length ? next : undefined,
                        };
                        setForm({
                          ...form,
                          permissions: newPerms as UserPermissions,
                        });
                      };
                      return (
                        <tr
                          key={mod}
                          className="border-b border-slate-50 last:border-0 hover:bg-slate-50"
                        >
                          <td className="px-3 py-2 font-medium text-slate-700 capitalize">
                            {mod.replace(/_/g, " ")}
                          </td>
                          {PERMISSION_ACTIONS.map((action) => (
                            <td key={action} className="px-3 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={actions.includes(action)}
                                onChange={() => toggle(action)}
                                className="w-3.5 h-3.5 accent-indigo-600 cursor-pointer"
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {!editItem && (
            <div className="col-span-full">
              <Input
                label="Password *"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Temporary password"
              />
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete User"
        message={`Remove "${deleteTarget?.name}" from the system? This cannot be undone.`}
        confirmLabel="Delete User"
      />

      {/* Invite User Modal */}
      <Modal
        isOpen={showInviteModal}
        onClose={() => {
          setShowInviteModal(false);
          setInviteResult(null);
        }}
        title="Invite User"
        size="md"
        footer={
          inviteResult ? (
            <Button
              className="w-full"
              onClick={() => {
                setShowInviteModal(false);
                setInviteResult(null);
              }}
            >
              Done
            </Button>
          ) : (
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => setShowInviteModal(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSendInvite}
                loading={createInviteMut.isPending}
              >
                Send Invitation
              </Button>
            </div>
          )
        }
      >
        {inviteResult ? (
          <div className="flex flex-col gap-4">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
                <Check className="h-6 w-6 text-emerald-600" />
              </div>
              <p className="font-semibold text-slate-800">Invitation sent!</p>
              <p className="text-sm text-slate-500">
                An email has been sent to{" "}
                <span className="font-medium">{inviteResult.email}</span>
              </p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 flex items-center gap-2">
              <p className="text-xs text-slate-600 flex-1 break-all font-mono">
                {inviteResult.url}
              </p>
              <button
                onClick={handleCopyLink}
                className="shrink-0 p-2 rounded-lg hover:bg-slate-200 transition-colors"
                title="Copy link"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4 text-slate-500" />
                )}
              </button>
            </div>
            {copied && (
              <p className="text-xs text-center text-emerald-600">
                Copied to clipboard!
              </p>
            )}
            <p className="text-xs text-center text-slate-400">
              Link expires in 7 days. You can also copy it above to share
              manually.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {inviteError && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-2 text-sm">
                {inviteError}
              </div>
            )}
            <Input
              label="Email Address *"
              type="email"
              value={inviteForm.email}
              onChange={(e) =>
                setInviteForm({ ...inviteForm, email: e.target.value })
              }
              placeholder="user@example.com"
            />
            <Input
              label="Name (optional)"
              value={inviteForm.name}
              onChange={(e) =>
                setInviteForm({ ...inviteForm, name: e.target.value })
              }
              placeholder="Will be pre-filled for the user"
            />
            <Combobox
              label="Role *"
              value={inviteForm.role}
              onChange={(v) =>
                setInviteForm({
                  ...inviteForm,
                  role: v as UserRole,
                })
              }
              options={INVITE_ROLES.map((r) => ({
                value: r,
                label: r
                  .replace(/_/g, " ")
                  .replace(/\b\w/g, (c) => c.toUpperCase()),
              }))}
              allowClear={false}
            />
          </div>
        )}
      </Modal>

      {/* Pending Invitations Modal */}
      <Modal
        isOpen={showPendingInvites}
        onClose={() => setShowPendingInvites(false)}
        title="Pending Invitations"
        size="md"
        footer={
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setShowPendingInvites(false)}
          >
            Close
          </Button>
        }
      >
        {pendingInvites.length === 0 ? (
          <p className="text-center text-slate-400 py-6 text-sm">
            No pending invitations
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {(pendingInvites ).map((inv) => (
              <div
                key={inv.id}
                className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {inv.email}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-slate-500 capitalize">
                      {(inv.role ?? "").replace("_", " ")}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs text-slate-400">
                      Expires {new Date(inv.expires_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(inv.invite_url);
                  }}
                  className="p-2 rounded-lg hover:bg-slate-200 transition-colors"
                  title="Copy invite link"
                >
                  <Copy className="h-4 w-4 text-slate-400" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
