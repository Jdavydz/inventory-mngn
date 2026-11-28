import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Select } from "../../components/ui/Input";
import { useCustomers, useLocations, useProducts } from "../../hooks/useApi";
import { useToast } from "../../hooks/useToast";
import api from "../../lib/api";
import { formatCurrency } from "../../utils/helpers";

type RepairOrder = { id: number; reference: string; customer?: string; location?: string; product?: string; serialNumber?: string; vehicleRegistration?: string; issueDescription: string; diagnosis?: string; partsUsed?: Array<{ name: string; quantity?: number }>; estimatedCost: number; actualCost?: number; status: string; createdAt: string };
const STATUS_OPTIONS = ["intake", "diagnosing", "awaiting_approval", "waiting_parts", "in_progress", "ready_for_pickup", "completed", "cancelled"];

export default function ServiceOrders() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: orders = [] } = useQuery({ queryKey: ["service-orders"], queryFn: () => api.get<{ data: RepairOrder[] }>("/service-orders", { params: { per_page: 100 } }).then((response) => response.data.data) });
  const { data: customers = [] } = useCustomers();
  const { data: locations = [] } = useLocations();
  const { data: products = [] } = useProducts();
  const [form, setForm] = useState({ locationId: "", customerId: "", productId: "", serialNumber: "", vehicleRegistration: "", issueDescription: "", estimatedCost: "" });
  const [busy, setBusy] = useState(false);

  const createOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post("/service-orders", { ...form, customerId: form.customerId || null, productId: form.productId || null, estimatedCost: Number(form.estimatedCost || 0) });
      setForm({ ...form, customerId: "", productId: "", serialNumber: "", vehicleRegistration: "", issueDescription: "", estimatedCost: "" });
      await queryClient.invalidateQueries({ queryKey: ["service-orders"] });
      toast.success("Service ticket opened.");
    } catch (error) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message ?? "Could not open this service ticket.");
    } finally { setBusy(false); }
  };

  const updateStatus = async (order: RepairOrder, status: string) => {
    try {
      await api.patch(`/service-orders/${order.id}`, { status });
      await queryClient.invalidateQueries({ queryKey: ["service-orders"] });
      toast.success(`${order.reference} updated.`);
    } catch { toast.error("Could not update service ticket status."); }
  };

  const updateDetails = async (order: RepairOrder, updates: Record<string, unknown>) => {
    try {
      await api.patch(`/service-orders/${order.id}`, updates);
      await queryClient.invalidateQueries({ queryKey: ["service-orders"] });
      toast.success(`${order.reference} details saved.`);
    } catch { toast.error("Could not save service details."); }
  };

  return <div className="flex flex-col gap-5 animate-fade-in">
    <header><h2 className="text-xl font-bold text-slate-900">Service & Repairs</h2><p className="text-sm text-slate-500">Open repair tickets, track diagnosis and parts, and follow jobs through collection.</p></header>
    <Card><h3 className="mb-4 font-semibold">Open a service ticket</h3><form onSubmit={(event) => void createOrder(event)} className="grid gap-4 md:grid-cols-2">
      <Select label="Location *" value={form.locationId} onChange={(event) => setForm({ ...form, locationId: event.target.value })} options={locations.map((item) => ({ value: String(item.id), label: item.name }))} placeholder="Choose location" />
      <Select label="Customer" value={form.customerId} onChange={(event) => setForm({ ...form, customerId: event.target.value })} options={customers.map((item) => ({ value: String(item.id), label: item.name }))} placeholder="Walk-in" />
      <Select label="Product / device" value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })} options={products.map((item) => ({ value: String(item.id), label: item.name }))} placeholder="Optional" />
      <label className="text-sm font-medium text-slate-700">Serial number<input value={form.serialNumber} onChange={(event) => setForm({ ...form, serialNumber: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3" /></label>
      <label className="text-sm font-medium text-slate-700">Vehicle registration<input value={form.vehicleRegistration} onChange={(event) => setForm({ ...form, vehicleRegistration: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3" /></label>
      <label className="text-sm font-medium text-slate-700">Estimated cost<input type="number" min="0" step="0.01" value={form.estimatedCost} onChange={(event) => setForm({ ...form, estimatedCost: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3" /></label>
      <label className="text-sm font-medium text-slate-700 md:col-span-2">Reported issue *<textarea required value={form.issueDescription} onChange={(event) => setForm({ ...form, issueDescription: event.target.value })} rows={3} className="mt-1 w-full rounded-xl border border-slate-200 p-3" /></label>
      <div className="md:col-span-2 flex justify-end"><Button loading={busy} disabled={!form.locationId}>Create ticket</Button></div>
    </form></Card>
    <Card padding="none"><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs uppercase text-slate-500"><th className="p-4">Ticket</th><th className="p-4">Customer / Device</th><th className="p-4">Issue</th><th className="p-4">Diagnosis & parts</th><th className="p-4">Estimate</th><th className="p-4">Status</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id} className="border-b border-slate-50"><td className="p-4"><strong>{order.reference}</strong><p className="text-xs text-slate-500">{order.location}</p></td><td className="p-4">{order.customer ?? "Walk-in"}<p className="text-xs text-slate-500">{order.product ?? "Device / vehicle"} · {order.serialNumber ?? order.vehicleRegistration ?? "No serial recorded"}</p></td><td className="max-w-sm p-4">{order.issueDescription}</td><td className="min-w-52 p-4"><textarea aria-label={`Diagnosis for ${order.reference}`} defaultValue={order.diagnosis ?? ""} placeholder="Diagnosis" rows={2} onBlur={(event) => { if (event.target.value !== (order.diagnosis ?? "")) void updateDetails(order, { diagnosis: event.target.value }); }} className="w-full rounded-lg border border-slate-200 p-2 text-xs"/><input aria-label={`Parts used for ${order.reference}`} defaultValue={(order.partsUsed ?? []).map((part) => part.name).join(", ")} placeholder="Parts used, comma separated" onBlur={(event) => { const partsUsed = event.target.value.split(",").map((name) => name.trim()).filter(Boolean).map((name) => ({ name })); if (JSON.stringify(partsUsed) !== JSON.stringify(order.partsUsed ?? [])) void updateDetails(order, { partsUsed }); }} className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"/><label className="mt-1 block text-xs text-slate-500">Actual cost<input aria-label={`Actual repair cost for ${order.reference}`} type="number" min="0" step="0.01" defaultValue={order.actualCost ?? ""} onBlur={(event) => { if (event.target.value && Number(event.target.value) !== order.actualCost) void updateDetails(order, { actualCost: Number(event.target.value) }); }} className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2"/></label></td><td className="p-4">{formatCurrency(order.estimatedCost)}</td><td className="p-4"><div className="flex flex-col gap-2"><Badge variant={order.status === "completed" ? "success" : order.status === "cancelled" ? "danger" : "warning"}>{order.status.replaceAll("_", " ")}</Badge><select aria-label={`Update status for ${order.reference}`} value={order.status} onChange={(event) => void updateStatus(order, event.target.value)} className="h-8 rounded-lg border border-slate-200 px-2 text-xs">{STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></div></td></tr>)}{orders.length === 0 && <tr><td colSpan={6} className="p-10 text-center text-slate-500">No service tickets yet.</td></tr>}</tbody></table></div></Card>
  </div>;
}
