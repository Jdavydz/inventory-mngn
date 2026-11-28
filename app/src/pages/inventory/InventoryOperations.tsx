import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Barcode, ClipboardCheck, Download, FileUp, RefreshCw } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Select } from "../../components/ui/Input";
import { useToast } from "../../hooks/useToast";
import { useLocations, useSuppliers, useCreatePurchase, useProducts } from "../../hooks/useApi";
import { useAuthStore } from "../../store/authStore";
import { useIndustry } from "../../hooks/useIndustry";
import api from "../../lib/api";
import { formatCurrency } from "../../utils/helpers";

type OperationsTab = "counts" | "reorder" | "import" | "variants";
type CountItem = { id: number; expected_quantity: number; counted_quantity: number | null; note: string | null; stock_item: { id: number; product: { name: string }; variant?: { name: string }; quantity: number } };
type CountRecord = { id: number; reference: string; location_id: number; status: string; items: CountItem[] };
type ReorderLine = { stockItemId: number; productId: number; productVariantId?: number; productName: string; variantName?: string; locationId: number; locationName: string; quantity: number; reorderLevel: number; suggestedQuantity: number; estimatedCost: number };
type ImportBatch = { id: number; type: string; created: number; createdAt: string; undoneAt: string | null };

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"' && quoted && text[index + 1] === '"') { cell += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = "";
    } else cell += char;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = (rows.shift() ?? []).map((header) => header.replace(/^\uFEFF/, ""));
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
}

export default function InventoryOperations() {
  const [tab, setTab] = useState<OperationsTab>("counts");
  const [locationId, setLocationId] = useState("");
  const [countId, setCountId] = useState<number | null>(null);
  const [fileRows, setFileRows] = useState<Record<string, string>[]>([]);
  const [importType, setImportType] = useState("products");
  const [importPreview, setImportPreview] = useState<{ valid: number; duplicates: number; duplicateRows?: { row: number; message: string }[]; errors: { row: number; message: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [variantProductId, setVariantProductId] = useState("");
  const [variantForm, setVariantForm] = useState({ name: "", sku: "", barcode: "", sellingPrice: "", costPrice: "", openingStock: "" });
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const industry = useIndustry();
  const scopedLocation = user?.locationId ? String(user.locationId) : "";
  const effectiveLocation = locationId || scopedLocation;
  const { data: locations = [] } = useLocations();
  const { data: suppliers = [] } = useSuppliers();
  const { data: products = [] } = useProducts();
  const createPurchase = useCreatePurchase();

  const { data: countList = [], refetch: refetchCounts } = useQuery({
    queryKey: ["stock-counts", effectiveLocation],
    queryFn: () => api.get<{ data: CountRecord[] }>("/inventory/stock-counts", { params: effectiveLocation ? { location_id: effectiveLocation } : {} }).then((response) => response.data.data),
  });
  const activeCount = countList.find((count) => count.id === countId) ?? countList.find((count) => count.status === "in_progress");
  const { data: reorderLines = [], refetch: refetchReorder } = useQuery({
    queryKey: ["reorder-suggestions", effectiveLocation],
    queryFn: () => api.get<{ data: ReorderLine[] }>("/inventory/reorder-suggestions", { params: effectiveLocation ? { location_id: effectiveLocation } : {} }).then((response) => response.data.data),
  });
  const { data: importBatches = [], refetch: refetchImportBatches } = useQuery({
    queryKey: ["import-batches"], enabled: tab === "import",
    queryFn: () => api.get<{ data: ImportBatch[] }>("/inventory/import-batches").then((response) => response.data.data),
  });

  const refreshCounts = async () => { await refetchCounts(); await queryClient.invalidateQueries({ queryKey: ["stock"] }); await queryClient.invalidateQueries({ queryKey: ["stock-adjustments"] }); };

  const startCount = async () => {
    if (!effectiveLocation) { toast.error("Choose a location before starting a stock count."); return; }
    setBusy(true);
    try {
      const { data } = await api.post<{ data: CountRecord }>("/inventory/stock-counts", { location_id: effectiveLocation });
      setCountId(data.data.id);
      await refreshCounts();
      toast.success(`Stock count ${data.data.reference} started.`);
    } catch { toast.error("Could not start the stock count."); }
    finally { setBusy(false); }
  };

  const updateCountedQuantity = async (item: CountItem, value: string) => {
    if (!activeCount || value === "") return;
    await api.patch(`/inventory/stock-counts/${activeCount.id}/items/${item.id}`, { counted_quantity: Number(value) });
    await refreshCounts();
  };

  const completeCount = async () => {
    if (!activeCount) return;
    setBusy(true);
    try {
      await api.post(`/inventory/stock-counts/${activeCount.id}/complete`);
      await refreshCounts();
      await refetchReorder();
      toast.success("Stock count completed and variances applied.");
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      toast.error(message ?? "Complete each count line before finishing.");
    } finally { setBusy(false); }
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    const rows = parseCsv(await file.text());
    setFileRows(rows);
    setImportPreview(null);
    if (rows.length === 0) toast.error("The selected CSV has no data rows.");
  };

  const previewImport = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/inventory/import", { type: importType, rows: fileRows, location_id: effectiveLocation || undefined, preview: true });
      setImportPreview(data.data);
    } catch (error) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message ?? "Could not validate this import.");
    } finally { setBusy(false); }
  };

  const applyImport = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/inventory/import", { type: importType, rows: fileRows, location_id: effectiveLocation || undefined });
      toast.success(`Imported ${data.data.created} records. ${data.data.skippedDuplicates} duplicates skipped.`);
      setFileRows([]); setImportPreview(null);
      await queryClient.invalidateQueries();
      await refetchImportBatches();
    } catch (error) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message ?? "Import failed. Fix the listed CSV rows and try again.");
    } finally { setBusy(false); }
  };

  const downloadImportErrors = () => {
    if (!importPreview) return;
    const lines = ["row,message", ...importPreview.errors.map((error) => `${error.row},"${error.message.replaceAll('"', '""')}"`), ...(importPreview.duplicateRows ?? []).map((duplicate) => `${duplicate.row},"${duplicate.message}"`)];
    const href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = href; anchor.download = "import-row-errors.csv"; anchor.click(); URL.revokeObjectURL(href);
  };

  const undoImport = async (batch: ImportBatch) => {
    setBusy(true);
    try {
      await api.delete(`/inventory/import-batches/${batch.id}`);
      await refetchImportBatches(); await queryClient.invalidateQueries();
      toast.success("Import batch was safely undone.");
    } catch (error) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message ?? "This import has already been used and cannot be undone safely.");
    } finally { setBusy(false); }
  };

  const createReorderDraft = async () => {
    if (!effectiveLocation) { toast.error("Choose a location before creating a purchase draft."); return; }
    const supplierId = suppliers[0]?.id;
    if (!supplierId) { toast.error("Add a supplier before creating a reorder draft."); return; }
    const lines = reorderLines.filter((line) => line.locationId === Number(effectiveLocation) && line.suggestedQuantity > 0);
    if (!lines.length) { toast.error("No reorder suggestions for this location."); return; }
    await createPurchase.mutateAsync({ supplierId, locationId: effectiveLocation, items: lines.map((line) => ({ productId: line.productId, productVariantId: line.productVariantId, quantity: line.suggestedQuantity, unitCost: line.estimatedCost / line.suggestedQuantity })) });
    toast.success("Draft purchase order created from the reorder suggestions.");
    await queryClient.invalidateQueries({ queryKey: ["purchases-page"] });
  };

  const downloadTemplate = () => {
    const headers = importType === "products" ? "name,sku,barcode,category,unit,cost_price,selling_price,reorder_level,opening_stock" : "name,phone,email,address,contact_person";
    const blob = new Blob([`${headers}\n`], { type: "text/csv;charset=utf-8" });
    const href = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = href; anchor.download = `${importType}-import-template.csv`; anchor.click(); URL.revokeObjectURL(href);
  };

  const createVariant = async () => {
    if (!variantProductId || !variantForm.name || !variantForm.sku || variantForm.sellingPrice === "") {
      toast.error("Choose a product and enter a name, SKU, and selling price.");
      return;
    }
    setBusy(true);
    try {
      await api.post(`/products/${variantProductId}/variants`, {
        name: variantForm.name, sku: variantForm.sku, barcode: variantForm.barcode || null,
        sellingPrice: Number(variantForm.sellingPrice), costPrice: Number(variantForm.costPrice || 0),
        locationId: effectiveLocation || undefined, openingStock: Number(variantForm.openingStock || 0),
      });
      setVariantForm({ name: "", sku: "", barcode: "", sellingPrice: "", costPrice: "", openingStock: "" });
      await queryClient.invalidateQueries();
      toast.success("Product variant created.");
    } catch (error) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message ?? "Could not create this variant.");
    } finally { setBusy(false); }
  };

  return <div className="flex flex-col gap-5 animate-fade-in">
    <div><h2 className="text-xl font-bold text-slate-900">Inventory Operations</h2><p className="text-sm text-slate-500">Count, replenish and onboard stock across your locations.</p></div>
    <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_auto]"><Select label="Location" value={effectiveLocation} disabled={Boolean(scopedLocation)} onChange={(event) => setLocationId(event.target.value)} options={locations.map((location) => ({ value: String(location.id), label: location.name }))} placeholder="Choose a location" /><div className="flex flex-wrap items-end gap-2">{(["counts", "reorder", "import", ...(industry.supportsVariants ? ["variants" as const] : [])] as OperationsTab[]).map((key) => <Button key={key} variant={tab === key ? "primary" : "outline"} onClick={() => setTab(key)}>{key === "counts" ? "Stock counts" : key === "reorder" ? "Replenishment" : key === "import" ? "Import data" : "Product variants"}</Button>)}</div></div>

    {tab === "variants" && <Card><div className="mb-5"><h3 className="font-semibold text-slate-900">Variants and barcode setup</h3><p className="text-xs text-slate-500">Create size, color, model, or pack variants with their own SKU, barcode, price, and opening stock.</p></div><div className="grid gap-4 md:grid-cols-2"><Select label="Base product" value={variantProductId} onChange={(event) => setVariantProductId(event.target.value)} options={products.map((product) => ({ value: String(product.id), label: `${product.name} · ${product.sku}` }))} placeholder="Choose a product" />{(["name", "sku", "barcode", "sellingPrice", "costPrice", "openingStock"] as const).map((field) => <label key={field} className="block text-sm font-medium text-slate-700">{({ name: "Variant name", sku: "Variant SKU", barcode: "Barcode", sellingPrice: "Selling price", costPrice: "Cost price", openingStock: "Opening stock" })[field]}<input className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" type={field.includes("Price") || field === "openingStock" ? "number" : "text"} min={field.includes("Price") || field === "openingStock" ? "0" : undefined} step={field.includes("Price") ? "0.01" : undefined} value={variantForm[field]} onChange={(event) => setVariantForm({ ...variantForm, [field]: event.target.value })} /></label>)}</div><div className="mt-5 flex justify-end"><Button loading={busy} onClick={() => void createVariant()}>Create variant</Button></div></Card>}

    {tab === "counts" && <Card padding="none"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div><h3 className="font-semibold text-slate-900">Physical stock counts</h3><p className="text-xs text-slate-500">Count each listed item; completing applies and records any variance.</p></div><div className="flex gap-2"><Button variant="outline" icon={<RefreshCw size={15}/>} onClick={() => void refreshCounts()}>Refresh</Button><Button icon={<ClipboardCheck size={15}/>} loading={busy} onClick={() => void startCount()}>Start count</Button></div></div>
      {activeCount ? <><div className="flex items-center justify-between px-4 py-3"><span className="text-sm font-semibold">{activeCount.reference}</span><Badge variant="warning">In progress</Badge></div><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-y border-slate-100 text-left text-xs uppercase text-slate-500"><th className="px-4 py-3">Product</th><th className="px-4 py-3">Expected</th><th className="px-4 py-3">Counted</th><th className="px-4 py-3">Variance</th></tr></thead><tbody>{activeCount.items.map((item) => <tr key={item.id} className="border-b border-slate-50"><td className="px-4 py-3 font-medium">{item.stock_item?.product?.name}{item.stock_item?.variant && <span className="ml-1 text-slate-500">· {item.stock_item.variant.name}</span>}</td><td className="px-4 py-3">{item.expected_quantity}</td><td className="px-4 py-3"><input type="number" min="0" defaultValue={item.counted_quantity ?? ""} onBlur={(event) => void updateCountedQuantity(item, event.target.value)} className="h-9 w-28 rounded-lg border border-slate-200 px-3" /></td><td className="px-4 py-3">{item.counted_quantity === null ? "—" : item.counted_quantity - item.expected_quantity}</td></tr>)}</tbody></table></div><div className="flex justify-end p-4"><Button loading={busy} onClick={() => void completeCount()}>Apply count</Button></div></> : <p className="p-10 text-center text-sm text-slate-500">No active count. Start a count to snapshot this location’s stock.</p>}
      {countList.filter((count) => count.status === "completed").length > 0 && <div className="border-t border-slate-100 p-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Recent completed counts</p><div className="flex flex-wrap gap-2">{countList.filter((count) => count.status === "completed").slice(0, 5).map((count) => <Badge key={count.id} variant="success">{count.reference}</Badge>)}</div></div>}
    </Card>}

    {tab === "reorder" && <Card padding="none"><div className="flex items-center justify-between gap-3 p-4"><div><h3 className="font-semibold text-slate-900">Reorder suggestions</h3><p className="text-xs text-slate-500">Uses the reorder point and recent 30-day sales to suggest up to 14 days of cover.</p></div><div className="flex gap-2"><Button variant="outline" icon={<RefreshCw size={15}/>} onClick={() => void refetchReorder()}>Refresh</Button><Button onClick={() => void createReorderDraft()}>Create purchase draft</Button></div></div><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-y border-slate-100 text-left text-xs uppercase text-slate-500"><th className="px-4 py-3">Product</th><th className="px-4 py-3">Location</th><th className="px-4 py-3">On hand</th><th className="px-4 py-3">Reorder at</th><th className="px-4 py-3">Suggested</th><th className="px-4 py-3">Estimated cost</th></tr></thead><tbody>{reorderLines.filter((line) => !effectiveLocation || line.locationId === Number(effectiveLocation)).map((line) => <tr key={line.stockItemId} className="border-b border-slate-50"><td className="px-4 py-3 font-medium">{line.productName}{line.variantName && ` · ${line.variantName}`}</td><td className="px-4 py-3">{line.locationName}</td><td className="px-4 py-3 text-red-600">{line.quantity}</td><td className="px-4 py-3">{line.reorderLevel}</td><td className="px-4 py-3 font-semibold">{line.suggestedQuantity}</td><td className="px-4 py-3">{formatCurrency(line.estimatedCost)}</td></tr>)}{reorderLines.length === 0 && <tr><td colSpan={6} className="p-10 text-center text-slate-500">Nothing is below its reorder point.</td></tr>}</tbody></table></div></Card>}

    {tab === "import" && <><Card><div className="mb-5"><h3 className="font-semibold text-slate-900">Import existing records</h3><p className="text-xs text-slate-500">Preview required fields and duplicates before writing records.</p></div><div className="grid gap-4 md:grid-cols-2"><Select label="Record type" value={importType} onChange={(event) => { setImportType(event.target.value); setImportPreview(null); }} options={[{ value: "products", label: "Products & opening stock" }, { value: "customers", label: "Customers" }, { value: "suppliers", label: "Suppliers" }]} />{importType === "products" && <Select label="Opening stock location" value={effectiveLocation} disabled={Boolean(scopedLocation)} onChange={(event) => setLocationId(event.target.value)} options={locations.map((location) => ({ value: String(location.id), label: location.name }))} placeholder="Skip opening stock" />}</div><div className="mt-5 flex flex-wrap gap-2"><Button variant="outline" icon={<Download size={15}/>} onClick={downloadTemplate}>Download CSV template</Button><label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"><FileUp size={15}/>Choose CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => void importFile(event.target.files?.[0])}/></label>{fileRows.length > 0 && <Button loading={busy} onClick={() => void previewImport()}>Preview {fileRows.length} rows</Button>}</div>{importPreview && <div className="mt-5 rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap gap-2"><Badge variant="success">{importPreview.valid} ready</Badge><Badge variant="warning">{importPreview.duplicates} duplicates skipped</Badge>{importPreview.errors.length > 0 && <Badge variant="danger">{importPreview.errors.length} errors</Badge>}</div>{(importPreview.errors.length > 0 || (importPreview.duplicateRows?.length ?? 0) > 0) && <Button className="mt-3" size="sm" variant="outline" onClick={downloadImportErrors}>Download row error report</Button>}{importPreview.errors.length > 0 && <ul className="mt-3 space-y-1 text-sm text-red-600">{importPreview.errors.slice(0, 10).map((error) => <li key={`${error.row}-${error.message}`}>Row {error.row}: {error.message}</li>)}</ul>}<div className="mt-4 flex justify-end"><Button disabled={importPreview.valid === 0 || importPreview.errors.length > 0} loading={busy} onClick={() => void applyImport()}>Import valid records</Button></div></div>}<p className="mt-5 text-xs text-slate-500"><Barcode size={14} className="mr-1 inline"/>Product files may include unique SKU/barcode, category, unit, prices and opening stock.</p></Card><Card padding="none"><div className="border-b border-slate-100 p-4"><h3 className="font-semibold">Recent import batches</h3><p className="text-xs text-slate-500">Undo is available only while imported records remain unused and unchanged.</p></div><div className="divide-y divide-slate-100">{importBatches.map((batch) => <div key={batch.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-sm font-medium capitalize">{batch.type} · {batch.created} records</p><p className="text-xs text-slate-500">{new Date(batch.createdAt).toLocaleString()}{batch.undoneAt ? " · Undone" : ""}</p></div>{!batch.undoneAt && <Button size="sm" variant="outline" loading={busy} onClick={() => void undoImport(batch)}>Undo batch</Button>}</div>)}{importBatches.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No import batches recorded.</p>}</div></Card></>}
  </div>;
}
