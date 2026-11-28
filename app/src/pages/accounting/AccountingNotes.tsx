import { useState } from "react";
import { Plus, Search, Check, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Table";
import { useToast } from "../../hooks/useToast";
import { useDebounce } from "../../hooks/useDebounce";
import {
  useApproveCreditNote,
  useApproveDebitNote,
  useCreateCreditNote,
  useCreateDebitNote,
  useCreditNotes,
  useDebitNotes,
  useCustomers,
  useLocations,
  useProducts,
  usePurchases,
  useSuppliers,
  useRejectCreditNote,
  useRejectDebitNote,
} from "../../hooks/useApi";
import { formatCurrency, formatDate } from "../../utils/helpers";
import type { CreditNote, DebitNote, Purchase } from "../../types";

type NoteKind = "credit" | "debit";
type NoteLine = { productId: string; description: string; quantity: string; price: string; discount: string };

const newLine = (): NoteLine => ({ productId: "", description: "", quantity: "1", price: "", discount: "0" });

export default function AccountingNotes() {
  const toast = useToast();
  const [kind, setKind] = useState<NoteKind>("credit");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [dialog, setDialog] = useState<NoteKind | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [purchaseId, setPurchaseId] = useState("");
  const [reason, setReason] = useState("return");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<NoteLine[]>([newLine()]);
  const debouncedSearch = useDebounce(search, 350);
  const params = { page, per_page: 10, ...(debouncedSearch && { search: debouncedSearch }), ...(status !== "all" && { status }) };

  const { data: credits = { items: [], total: 0 }, isLoading: creditsLoading } = useCreditNotes(kind === "credit" ? params : undefined);
  const { data: debits = { items: [], total: 0 }, isLoading: debitsLoading } = useDebitNotes(kind === "debit" ? params : undefined);
  const { data: customers = [] } = useCustomers();
  const { data: suppliers = [] } = useSuppliers();
  const { data: products = [] } = useProducts();
  const { data: locations = [] } = useLocations();
  const { data: purchases = [] } = usePurchases();
  const createCredit = useCreateCreditNote();
  const createDebit = useCreateDebitNote();
  const approveCredit = useApproveCreditNote();
  const approveDebit = useApproveDebitNote();
  const rejectCredit = useRejectCreditNote();
  const rejectDebit = useRejectDebitNote();
  const pageSize = 10;
  const selectedPurchase = (purchases as Purchase[]).find((purchase) => String(purchase.id) === purchaseId);

  function closeDialog() {
    setDialog(null);
    setLines([newLine()]);
    setNotes("");
  }

  function updateLine(index: number, patch: Partial<NoteLine>) {
    setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line));
  }

  async function submitNote() {
    const validLines = lines.filter((line) => line.description.trim() && Number(line.quantity) > 0 && Number(line.price) >= 0);
    if (validLines.length === 0 || !locationId) {
      toast.error("Select a location and add at least one valid line item.");
      return;
    }
    try {
      if (dialog === "credit") {
        if (!customerId) {
          toast.error("Select a customer for the credit note.");
          return;
        }
        await createCredit.mutateAsync({
          customer_id: customerId,
          location_id: locationId,
          issue_date: new Date().toISOString().slice(0, 10),
          reason,
          notes,
          items: validLines.map((line) => ({
            product_id: line.productId || null,
            description: line.description,
            quantity: Number(line.quantity),
            unit_price: Number(line.price),
            discount: Number(line.discount || 0),
          })),
        });
      } else {
        if (!supplierId) {
          toast.error("Select a supplier for the debit note.");
          return;
        }
        if (reason === "return" && (!selectedPurchase || validLines.some((line) => !line.productId))) {
          toast.error("Choose a received purchase and its product line for a supplier return.");
          return;
        }
        await createDebit.mutateAsync({
          purchase_id: reason === "return" ? purchaseId : null,
          supplier_id: supplierId,
          location_id: locationId,
          issue_date: new Date().toISOString().slice(0, 10),
          reason,
          notes,
          items: validLines.map((line) => ({
            product_id: line.productId || null,
            purchase_item_id: reason === "return" ? selectedPurchase?.items.find((item) => item.productId === line.productId)?.id : null,
            description: line.description,
            quantity: Number(line.quantity),
            unit_cost: Number(line.price),
          })),
        });
      }
      toast.success(`${dialog === "credit" ? "Credit" : "Debit"} note created and queued for approval.`);
      closeDialog();
    } catch (error) {
      toast.error((error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Could not create the note.");
    }
  }

  function processDecision(note: CreditNote | DebitNote, approve: boolean) {
    if (!approve && !window.confirm("Reject this note?")) return;
    const rejectReason = approve ? "" : window.prompt("Reason for rejection:")?.trim();
    if (!approve && !rejectReason) return;
    if ("creditNoteNumber" in note) {
      if (approve) approveCredit.mutate(Number(note.id), { onError: () => toast.error("Could not approve credit note."), onSuccess: () => toast.success("Credit note approved.") });
      else rejectCredit.mutate({ id: Number(note.id), reason: rejectReason! }, { onError: () => toast.error("Could not reject credit note."), onSuccess: () => toast.success("Credit note rejected.") });
    } else if (approve) {
      approveDebit.mutate(Number(note.id), { onError: () => toast.error("Could not approve debit note."), onSuccess: () => toast.success("Debit note approved.") });
    } else {
      rejectDebit.mutate({ id: Number(note.id), reason: rejectReason! }, { onError: () => toast.error("Could not reject debit note."), onSuccess: () => toast.success("Debit note rejected.") });
    }
  }

  const visibleNotes = (kind === "credit" ? credits.items : debits.items) as Array<CreditNote | DebitNote>;
  const total = kind === "credit" ? credits.total : debits.total;
  const loading = kind === "credit" ? creditsLoading : debitsLoading;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button variant={kind === "credit" ? "primary" : "outline"} onClick={() => { setKind("credit"); setPage(1); }}>Credit notes</Button>
          <Button variant={kind === "debit" ? "primary" : "outline"} onClick={() => { setKind("debit"); setPage(1); }}>Debit notes</Button>
        </div>
        <Button icon={<Plus size={16} />} onClick={() => { setDialog(kind); setLocationId(String(locations[0]?.id ?? "")); }}>New {kind} note</Button>
      </div>

      <Card padding="none">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-56 flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search note number or party…" className="h-9 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm" />
          </div>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm">
            <option value="all">All statuses</option>
            <option value="pending_approval">Pending approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400"><th className="px-4 py-3">Note</th><th className="px-4 py-3">Party</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3">Actions</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">Loading notes…</td></tr> : visibleNotes.length === 0 ? <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">No notes found.</td></tr> : visibleNotes.map((note) => {
                const isCredit = "creditNoteNumber" in note;
                return <tr key={`${kind}-${note.id}`} className="border-b border-slate-50">
                  <td className="px-4 py-3 font-medium">{isCredit ? note.creditNoteNumber : note.debitNoteNumber}</td>
                  <td className="px-4 py-3">{isCredit ? note.customer?.name : note.supplier?.name}</td>
                  <td className="px-4 py-3">{formatDate(note.issueDate)}</td>
                  <td className="px-4 py-3 capitalize">{note.reason.replaceAll("_", " ")}</td>
                  <td className="px-4 py-3 capitalize">{note.status.replaceAll("_", " ")}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatCurrency(note.total)}</td>
                  <td className="px-4 py-3">{note.status === "pending_approval" && <div className="flex gap-1"><button aria-label="Approve note" onClick={() => processDecision(note, true)} className="rounded bg-emerald-50 p-1.5 text-emerald-700"><Check size={15} /></button><button aria-label="Reject note" onClick={() => processDecision(note, false)} className="rounded bg-red-50 p-1.5 text-red-700"><X size={15} /></button></div>}</td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 px-4 py-3"><Pagination page={page} pageSize={pageSize} total={total} onChange={setPage} /></div>
      </Card>

      <Modal isOpen={dialog !== null} onClose={closeDialog} title={`New ${dialog ?? ""} note`} size="lg" footer={<><Button variant="outline" onClick={closeDialog}>Cancel</Button><Button onClick={submitNote} disabled={createCredit.isPending || createDebit.isPending}>{createCredit.isPending || createDebit.isPending ? "Saving…" : "Create note"}</Button></>}>
        <div className="grid gap-4 md:grid-cols-2">
          {dialog === "credit" ? <Select label="Customer" value={customerId} onChange={(event) => setCustomerId(event.target.value)} options={[{ value: "", label: "Select customer…" }, ...customers.map((customer) => ({ value: String(customer.id), label: customer.name }))]} /> : <Select label="Supplier" value={supplierId} onChange={(event) => setSupplierId(event.target.value)} options={[{ value: "", label: "Select supplier…" }, ...suppliers.map((supplier) => ({ value: String(supplier.id), label: supplier.name }))]} />}
          <Select label="Location" value={locationId} onChange={(event) => setLocationId(event.target.value)} options={[{ value: "", label: "Select location…" }, ...locations.map((location) => ({ value: String(location.id), label: location.name }))]} />
          <Select label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} options={dialog === "credit" ? [{ value: "return", label: "Return" }, { value: "discount", label: "Discount" }, { value: "error_correction", label: "Correction" }, { value: "other", label: "Other" }] : [{ value: "return", label: "Return to supplier" }, { value: "quality_issue", label: "Quality issue" }, { value: "error_correction", label: "Correction" }, { value: "other", label: "Other" }]} />
          {dialog === "debit" && <Select label="Purchase (required for return)" value={purchaseId} onChange={(event) => {
            setPurchaseId(event.target.value);
            const purchase = (purchases as Purchase[]).find((item) => String(item.id) === event.target.value);
            if (purchase) { setSupplierId(String(purchase.supplierId)); setLocationId(String(purchase.locationId)); }
          }} options={[{ value: "", label: "Select received purchase…" }, ...(purchases as Purchase[]).filter((purchase) => ["received", "partial"].includes(purchase.status)).map((purchase) => ({ value: String(purchase.id), label: `${purchase.poNumber} · ${purchase.supplier?.name ?? "Supplier"}` }))]} />}
        </div>
        <div className="mt-4 flex flex-col gap-3">
          {lines.map((line, index) => (
            <div key={index} className="grid gap-2 rounded-xl border border-slate-100 p-3 md:grid-cols-2">
              {dialog === "debit" && reason === "return" && selectedPurchase ? <Select label="Purchased item" value={line.productId} onChange={(event) => {
                const purchaseItem = selectedPurchase.items.find((item) => item.productId === event.target.value);
                updateLine(index, { productId: event.target.value, description: purchaseItem?.product?.name ?? "", price: String(purchaseItem?.unitCost ?? "") });
              }} options={[{ value: "", label: "Select item…" }, ...selectedPurchase.items.map((item) => ({ value: String(item.productId), label: `${item.product?.name ?? "Product"} · received ${item.receivedQuantity}` }))]} /> : <Select label="Product (optional)" value={line.productId} onChange={(event) => {
                const product = products.find((item) => String(item.id) === event.target.value);
                updateLine(index, { productId: event.target.value, description: product?.name ?? line.description, price: String(dialog === "credit" ? product?.sellingPrice ?? line.price : product?.unitCost ?? line.price) });
              }} options={[{ value: "", label: "Select product…" }, ...products.map((product) => ({ value: String(product.id), label: product.name }))]} />}
              <Input label="Description" value={line.description} onChange={(event) => updateLine(index, { description: event.target.value })} />
              <Input label="Quantity" type="number" min="1" value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })} />
              <Input label={dialog === "credit" ? "Unit price" : "Unit cost"} type="number" min="0" value={line.price} onChange={(event) => updateLine(index, { price: event.target.value })} />
              {dialog === "credit" && <Input label="Discount" type="number" min="0" value={line.discount} onChange={(event) => updateLine(index, { discount: event.target.value })} />}
              {lines.length > 1 && <Button variant="outline" size="sm" onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}>Remove line</Button>}
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setLines((current) => [...current, newLine()])}>Add line</Button>
          <Textarea label="Notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
          {dialog === "debit" && reason === "return" && <p className="text-xs text-slate-500">Supplier returns are checked against received purchase quantities and available stock when approved.</p>}
        </div>
      </Modal>
    </div>
  );
}
