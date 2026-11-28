import { useState } from "react";
import {
  Plus,
  Search,
  Filter,
  Package,
  AlertTriangle,
  Calendar,
  Edit2,
  Trash2,
  Eye,
  Download,
  ClipboardList,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input, Textarea } from "../../components/ui/Input";
import { Combobox } from "../../components/ui/Combobox";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { Table, Pagination } from "../../components/ui/Table";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Drawer } from "../../components/ui/Drawer";
import {
  formatCurrency,
  formatDate,
  daysUntilExpiry,
  downloadCSV,
} from "../../utils/helpers";
import {
  usePagedApiList,
  useLocations,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useUpdateStock,
} from "../../hooks/useApi";
import { usePermissions } from "../../hooks/usePermissions";
import { useDebounce } from "../../hooks/useDebounce";
import { useIndustry } from "../../hooks/useIndustry";
import { getItemSingular } from "../../utils/industries";
import type { Product } from "../../types";

type TabType = "products" | "stock" | "adjustments";

interface ProductFormState {
  name: string;
  genericName: string;
  category: string;
  sku: string;
  barcode: string;
  manufacturer: string;
  form: string;
  strength: string;
  unit: string;
  unitCost: string;
  sellingPrice: string;
  wholesalePrice: string;
  reorderLevel: string;
  maxStockLevel: string;
  requiresPrescription: boolean;
  expiryDate: string;
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  genericName: "",
  category: "General",
  sku: "",
  barcode: "",
  manufacturer: "",
  form: "",
  strength: "",
  unit: "Piece",
  unitCost: "",
  sellingPrice: "",
  wholesalePrice: "",
  reorderLevel: "20",
  maxStockLevel: "500",
  requiresPrescription: false,
  expiryDate: "",
};

interface AdjustmentFormState {
  productId: string;
  locationId: string;
  quantity: string;
  type: "addition" | "deduction" | "correction";
  reason: string;
}

const EMPTY_ADJ: AdjustmentFormState = {
  productId: "",
  locationId: "",
  quantity: "",
  type: "addition",
  reason: "",
};

export default function Inventory() {
  const { can } = usePermissions();
  const industry = useIndustry();
  const categories = ["All", ...industry.categories];
  const [tab, setTab] = useState<TabType>("products");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [page, setPage] = useState(1);
  const [stockLocationFilter, setStockLocationFilter] = useState("all");

  const debouncedSearch = useDebounce(search, 400);

  const PAGE_SIZE = 12;
  const productApiParams: Record<string, unknown> = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(category !== "All" && { category }),
    page,
    per_page: PAGE_SIZE,
  };

  const { data: productPage, isLoading: productsLoading } =
    usePagedApiList<Product>("/products", "products-page", productApiParams);
  const stockParams = {
    ...(stockLocationFilter !== "all" && { location_id: stockLocationFilter }),
    page,
    per_page: PAGE_SIZE,
  };
  const { data: stockPage } = usePagedApiList<import("../../types").StockItem>("/stock", "stock-page", stockParams, true);
  const { data: adjustmentPage } = usePagedApiList<{
    id: number; productId: number; productName: string; locationId: number;
    locationName: string; quantityBefore: number; quantityAfter: number;
    quantityDelta: number; reason: string; date: string; adjustedBy: string;
  }>("/stock-adjustments", "stock-adjustments-page", { page, per_page: PAGE_SIZE }, true);
  const adjustments = adjustmentPage?.items ?? [];
  const { data: apiLocations } = useLocations();
  const createProductMut = useCreateProduct();
  const updateProductMut = useUpdateProduct();
  const deleteProductMut = useDeleteProduct();
  const updateStockMut = useUpdateStock();

  const productList: Product[] = productPage?.items ?? [];
  const MOCK_STOCK = stockPage?.items ?? [];
  const MOCK_LOCATIONS = apiLocations ?? [];
  const [showFormModal, setShowFormModal] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const emptyProductForm = () => ({
    ...EMPTY_FORM,
    category: industry.categories[0] ?? "Other",
    unit: industry.defaultUnit,
  });
  const [saving, setSaving] = useState(false);

  const [showAdjModal, setShowAdjModal] = useState(false);
  const [adjForm, setAdjForm] = useState<AdjustmentFormState>(EMPTY_ADJ);
  const [adjSaving, setAdjSaving] = useState(false);

  if (productsLoading)
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading inventory…
      </div>
    );

  const filteredProducts = productList;
  const paginatedProducts = productList;

  const handleExport = () => {
    if (tab === "products") {
      downloadCSV(
        "products.csv",
        filteredProducts.map((p) => ({
          Name: p.name,
          "Generic Name": p.genericName ?? "",
          SKU: p.sku,
          Category: p.category,
          Form: p.form ?? "",
          Unit: p.unit ?? "",
          "Unit Cost": p.unitCost,
          "Selling Price": p.sellingPrice,
          "Reorder Level": p.reorderLevel ?? "",
        })),
      );
    } else if (tab === "stock") {
      downloadCSV(
        "stock_levels.csv",
        filteredStockWithProduct.map((s) => ({
          Product: s.product?.name ?? "",
          SKU: s.product?.sku ?? "",
          Location: s.location?.name ?? "",
          Quantity: s.quantity,
          "Expiry Date": s.expiryDate ? formatDate(s.expiryDate) : "",
        })),
      );
    } else {
      downloadCSV(
        "adjustments.csv",
        adjustments.map((a) => ({
          Date: a.date,
          Product: a.productName,
          Location: a.locationName,
          Type: a.quantityDelta < 0 ? "deduction" : "addition",
          Quantity: Math.abs(a.quantityDelta),
          Reason: a.reason,
        })),
      );
    }
  };

  const stockWithProduct = (MOCK_STOCK ).map((s) => ({
    ...s,
    product: s.product ?? productList.find((p) => p.id === s.productId),
    location:
      s.location ?? MOCK_LOCATIONS.find((l) => l.id === s.locationId),
  }));

  const filteredStockWithProduct =
    stockLocationFilter === "all"
      ? stockWithProduct
      : stockWithProduct.filter(
          (s) =>
            String(s.locationId) === stockLocationFilter ||
            String(s.location?.id) === stockLocationFilter,
        );

  const lowStockItems = filteredStockWithProduct.filter(
    (s) => s.quantity <= (s.product?.reorderLevel ?? 0),
  );
  const expiringItems = industry.tracksExpiry
    ? filteredStockWithProduct.filter(
        (s) => s.expiryDate && (daysUntilExpiry(s.expiryDate) ?? 999) <= 90,
      )
    : [];

  const openAdd = () => {
    setEditProduct(null);
    setForm(emptyProductForm());
    setShowFormModal(true);
  };

  const openEdit = (p: Product) => {
    setEditProduct(p);
    setForm({
      name: p.name,
      genericName: p.genericName ?? "",
      category: p.category,
      sku: p.sku,
      barcode: p.barcode ?? "",
      manufacturer: p.manufacturer ?? "",
      form: p.form ?? "Tablet",
      strength: p.strength ?? "",
      unit: p.unit,
      unitCost: String(p.unitCost ?? p.costPrice),
      sellingPrice: String(p.sellingPrice),
      wholesalePrice: String(p.wholesalePrice ?? ""),
      reorderLevel: String(p.reorderLevel),
      maxStockLevel: String(p.maxStockLevel ?? "500"),
      requiresPrescription: p.requiresPrescription ?? false,
      expiryDate: p.expiryDate ?? "",
    });
    setShowFormModal(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.sellingPrice) return;
    setSaving(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const costPrice = parseFloat(form.unitCost) || 0;
      const payload = {
        name: form.name,
        genericName: form.genericName,
        category: form.category,
        sku: form.sku,
        barcode: form.barcode,
        manufacturer: form.manufacturer,
        form: form.form,
        strength: form.strength,
        unit: form.unit,
        costPrice: costPrice,
        sellingPrice: parseFloat(form.sellingPrice),
        wholesalePrice: parseFloat(form.wholesalePrice) || 0,
        reorderLevel: parseInt(form.reorderLevel) || 20,
        maxStockLevel: parseInt(form.maxStockLevel) || 500,
        requiresPrescription: form.requiresPrescription,
        expiryDate: form.expiryDate || undefined,
      };
      if (editProduct) {
        await updateProductMut.mutateAsync({ id: editProduct.id, ...payload });
      } else {
        await createProductMut.mutateAsync(payload);
      }
      setShowFormModal(false);
      setEditProduct(null);
      setForm(emptyProductForm());
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await deleteProductMut.mutateAsync(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);
  };

  const handleAdjSave = async () => {
    if (!adjForm.productId || !adjForm.locationId || !adjForm.quantity) return;
    setAdjSaving(true);
    // Find stock item for this product+location and update
    const stockItem = MOCK_STOCK.find(
      (s) =>
        s.productId === adjForm.productId &&
        s.locationId === adjForm.locationId,
    );
    if (stockItem) {
      const delta =
        adjForm.type === "deduction"
          ? -parseInt(adjForm.quantity)
          : parseInt(adjForm.quantity);
      const newQty = Math.max(0, stockItem.quantity + delta);
      await updateStockMut.mutateAsync({
        id: stockItem.id,
        quantity: newQty,
        reason: adjForm.reason,
      });
    }
    setAdjSaving(false);
    setShowAdjModal(false);
    setAdjForm(EMPTY_ADJ);
  };

  const stockColumns = [
    {
      key: "product",
      header: "Product",
      render: (_: unknown, row: (typeof stockWithProduct)[0]) => (
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {row.product?.name}
          </p>
          <p className="text-xs text-slate-500">
            {row.product?.sku} · {row.product?.form}
          </p>
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      render: (_: unknown, row: (typeof stockWithProduct)[0]) => (
        <Badge variant={row.location?.type === "warehouse" ? "info" : "purple"}>
          {row.location?.name}
        </Badge>
      ),
    },
    {
      key: "quantity",
      header: "Qty on Hand",
      sortable: true,
      render: (v: unknown, row: (typeof stockWithProduct)[0]) => {
        const qty = v as number;
        const low = qty <= (row.product?.reorderLevel ?? 0);
        return (
          <div className="flex items-center gap-2">
            <span
              className={`text-sm font-bold ${low ? "text-red-600" : "text-slate-900"}`}
            >
              {qty}
            </span>
            {low && <AlertTriangle size={13} className="text-amber-500" />}
          </div>
        );
      },
    },
    {
      key: "batchNumber",
      header: "Batch",
      render: (v: unknown) => (
        <span className="text-sm text-slate-600 font-mono">{v as string}</span>
      ),
    },
    {
      key: "serialNumber",
      header: "Serial / Warranty",
      render: (_: unknown, row: (typeof stockWithProduct)[0]) => (
        <div className="flex flex-col gap-1">
          <input aria-label={`Serial number for ${row.product?.name}`} defaultValue={row.serialNumber ?? ""} placeholder="Serial no." className="h-7 w-28 rounded border border-slate-200 px-2 text-xs" onBlur={(event) => { if (event.target.value !== (row.serialNumber ?? "")) void updateStockMut.mutateAsync({ id: row.id, data: { serial_number: event.target.value || null } }); }} />
          <input aria-label={`Warranty end date for ${row.product?.name}`} type="date" defaultValue={row.warrantyUntil ?? ""} className="h-7 w-32 rounded border border-slate-200 px-2 text-xs" onBlur={(event) => { if (event.target.value !== (row.warrantyUntil ?? "")) void updateStockMut.mutateAsync({ id: row.id, data: { warranty_until: event.target.value || null } }); }} />
        </div>
      ),
    },
    ...(industry.tracksExpiry ? [{
      key: "expiryDate",
      header: "Expiry",
      render: (v: unknown) => {
        if (!v) return <span className="text-slate-400 text-sm">—</span>;
        const days = daysUntilExpiry(v as string) ?? 999;
        return (
          <div className="flex items-center gap-1.5">
            <span className="text-sm text-slate-700">
              {formatDate(v as string)}
            </span>
            {days <= 90 && (
              <Badge
                variant={days <= 30 ? "danger" : "warning"}
                className="text-xs"
              >
                {days}d
              </Badge>
            )}
          </div>
        );
      },
    }] : []),
    {
      key: "costPrice",
      header: "Cost Price",
      render: (_: unknown, row: (typeof stockWithProduct)[0]) => (
        <span className="text-sm text-slate-700">
          {formatCurrency(row.product?.costPrice ?? row.product?.unitCost ?? 0)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (_: unknown, row: (typeof stockWithProduct)[0]) => (
        <div className="flex items-center gap-1 justify-end">
          <button
            onClick={() => {
              const p = productList.find((x) => x.id === row.productId);
              if (p) setDetailProduct(p);
            }}
            className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 transition-colors"
          >
            <Eye size={14} />
          </button>
          <button
            onClick={() => {
              const p = productList.find((x) => x.id === row.productId);
              if (p) openEdit(p);
            }}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
          >
            <Edit2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {industry.inventoryLabel} Management
          </h2>
          <p className="text-sm text-slate-500">
            Manage {industry.itemLabel.toLowerCase()}, stock levels and adjustments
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
            icon={<Plus size={16} />}
            onClick={openAdd}
            disabled={!can("inventory", "add")}
          >
            Add {getItemSingular(industry)}
          </Button>
        </div>
      </div>

      {/* Alert cards */}
      {(lowStockItems.length > 0 || expiringItems.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-3">
          {lowStockItems.length > 0 && (
            <div className="flex items-center gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-xl">
              <AlertTriangle size={18} className="text-amber-600 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">
                  {lowStockItems.length} Low Stock Items
                </p>
                <p className="text-xs text-amber-600">
                  Below reorder level — place orders soon
                </p>
              </div>
            </div>
          )}
          {expiringItems.length > 0 && (
            <div className="flex items-center gap-3 p-3.5 bg-red-50 border border-red-200 rounded-xl">
              <Calendar size={18} className="text-red-600 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-800">
                  {expiringItems.length} {industry.itemLabel} Expiring Soon
                </p>
                <p className="text-xs text-red-600">Within the next 90 days</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Summary tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: `Total ${industry.itemLabel}`,
            value: productPage?.total ?? 0,
            icon: Package,
            color: "indigo",
          },
          {
            label: "Stock Items",
            value: MOCK_STOCK.length,
            icon: Package,
            color: "emerald",
          },
          {
            label: "Low Stock",
            value: lowStockItems.length,
            icon: AlertTriangle,
            color: "amber",
          },
          {
            label: industry.tracksExpiry ? "Expiring Soon" : "Adjustments",
            value: industry.tracksExpiry ? expiringItems.length : (adjustmentPage?.total ?? 0),
            icon: Calendar,
            color: "red",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0
              ${s.color === "indigo" ? "bg-indigo-50" : ""}
              ${s.color === "emerald" ? "bg-emerald-50" : ""}
              ${s.color === "amber" ? "bg-amber-50" : ""}
              ${s.color === "red" ? "bg-red-50" : ""}
            `}
            >
              {s.icon && (
                <s.icon
                  size={18}
                  className={`
                  ${s.color === "indigo" ? "text-indigo-600" : ""}
                  ${s.color === "emerald" ? "text-emerald-600" : ""}
                  ${s.color === "amber" ? "text-amber-600" : ""}
                  ${s.color === "red" ? "text-red-600" : ""}
                `}
                />
              )}
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {(["products", "stock", "adjustments"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium capitalize border-b-2 transition-all -mb-px ${
              tab === t
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {t === "stock"
              ? "Stock Levels"
              : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <Card padding="none">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-xs">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 h-9 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400"
            />
          </div>
          <div className="flex gap-2 items-center">
            <Filter size={15} className="text-slate-400 shrink-0" />
            <div className="flex gap-1 flex-wrap">
              {categories.slice(0, 5).map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setCategory(cat);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    category === cat
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          {tab === "adjustments" && (
            <Button
              size="sm"
              icon={<Plus size={14} />}
              onClick={() => setShowAdjModal(true)}
              className="ml-auto"
            >
              Record Adjustment
            </Button>
          )}
        </div>

        {tab === "products" && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    {[
                      getItemSingular(industry),
                      "Category",
                      "SKU",
                      ...(industry.hasDosageDetails ? ["Form"] : []),
                      "Cost Price",
                      "Sell Price",
                      "Reorder Lvl",
                      "",
                    ].map((h) => (
                      <th
                        key={h}
                        className="px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide text-left whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginatedProducts.map((product) => (
                    <tr
                      key={product.id}
                      className="border-b border-slate-50 hover:bg-slate-50 group"
                    >
                      <td className="px-5 py-3.5">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {product.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {product.genericName}
                          </p>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="info">{product.category}</Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-sm font-mono text-slate-600">
                          {product.sku}
                        </span>
                      </td>
                      {industry.hasDosageDetails && (
                        <td className="px-5 py-3.5">
                          <span className="text-sm text-slate-600">{product.form}</span>
                        </td>
                      )}
                      <td className="px-5 py-3.5">
                        <span className="text-sm text-slate-700">
                          {formatCurrency(
                            product.unitCost ?? product.costPrice,
                          )}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {formatCurrency(product.sellingPrice)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-sm text-slate-600">
                          {product.reorderLevel}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                          <button
                            onClick={() => setDetailProduct(product)}
                            className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 transition-colors"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => openEdit(product)}
                            disabled={!can("inventory", "edit")}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(product)}
                            disabled={!can("inventory", "delete")}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-slate-100">
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={productPage?.total ?? 0}
                onChange={setPage}
              />
            </div>
          </>
        )}

        {tab === "stock" && (
          <>
            <div className="px-5 pt-4 flex items-center gap-3">
              <label className="text-xs font-medium text-slate-500">
                Location:
              </label>
              <select
                value={stockLocationFilter}
                onChange={(e) => setStockLocationFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="all">All Locations</option>
                {(MOCK_LOCATIONS ).map((loc) => (
                  <option key={loc.id} value={String(loc.id)}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
            <Table
              data={filteredStockWithProduct}
              columns={stockColumns as Parameters<typeof Table>[0]["columns"]}
              keyExtractor={(r) => r.id}
            />
            <div className="px-5 py-3 border-t border-slate-100">
              <Pagination page={page} pageSize={PAGE_SIZE} total={stockPage?.total ?? 0} onChange={setPage} />
            </div>
          </>
        )}

        {tab === "adjustments" && (
          <>
            {adjustments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
                <ClipboardList size={40} className="opacity-30" />
                <p className="text-sm font-medium">No stock adjustments yet</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAdjModal(true)}
                >
                  Record Adjustment
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-100">
                      {[
                        "Product",
                        "Location",
                        "Type",
                        "Qty",
                        "Reason",
                        "Date",
                      ].map((h) => (
                        <th
                          key={h}
                          className="px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide text-left"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {adjustments.map((adj) => (
                      <tr
                        key={adj.id}
                        className="border-b border-slate-50 hover:bg-slate-50"
                      >
                        <td className="px-5 py-3.5 text-sm font-medium text-slate-900">
                          {adj.productName}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-600">
                          {adj.locationName}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge
                            variant={
                              adj.quantityDelta < 0 ? "danger" : "success"
                            }
                          >
                            {adj.quantityDelta < 0 ? "deduction" : "addition"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-sm font-bold text-slate-900">
                          {adj.quantityDelta > 0 ? "+" : ""}
                          {adj.quantityDelta}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-600">
                          {adj.reason || "—"}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-slate-500">
                          {formatDate(adj.date)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="px-5 py-3 border-t border-slate-100">
              <Pagination page={page} pageSize={PAGE_SIZE} total={adjustmentPage?.total ?? 0} onChange={setPage} />
            </div>
          </>
        )}
      </Card>

      {/* ── Add / Edit Product Modal ─────────────────────────────────── */}
      <Modal
        isOpen={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditProduct(null);
          setForm(emptyProductForm());
        }}
        title={editProduct ? "Edit Product" : "Add New Product"}
        size="xl"
        footer={
          <div className="flex gap-3 justify-end">
            <Button
              variant="outline"
              onClick={() => {
                setShowFormModal(false);
                setEditProduct(null);
                setForm(emptyProductForm());
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editProduct ? "Save Changes" : `Add ${getItemSingular(industry)}`}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={`${getItemSingular(industry)} Name *`}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={industry.hasDosageDetails ? "e.g. Ibuprofen 400mg Tablets" : "e.g. Product name"}
          />
          {industry.hasDosageDetails && (
            <Input
              label="Generic Name"
              value={form.genericName}
              onChange={(e) => setForm({ ...form, genericName: e.target.value })}
              placeholder="e.g. Ibuprofen"
            />
          )}
          <Combobox
            label="Category"
            value={form.category}
            onChange={(v) => setForm({ ...form, category: v })}
            options={industry.categories.map((c) => ({ value: c, label: c }))}
            allowClear={false}
          />
          <Input
            label="SKU"
            value={form.sku}
            onChange={(e) => setForm({ ...form, sku: e.target.value })}
            placeholder="Auto-generated if blank"
          />
          <Input
            label={industry.id === "electronics" ? "Brand / Manufacturer" : "Manufacturer"}
            value={form.manufacturer}
            onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
          />
          {industry.hasDosageDetails && (
            <>
              <Combobox
                label="Dosage Form"
                value={form.form}
                onChange={(v) => setForm({ ...form, form: v })}
                options={["Tablet", "Capsule", "Syrup", "Injection", "Cream", "Drops", "Inhaler"].map((v) => ({ value: v, label: v }))}
                allowClear={false}
              />
              <Input
                label="Strength"
                value={form.strength}
                onChange={(e) => setForm({ ...form, strength: e.target.value })}
                placeholder="e.g. 400mg"
              />
            </>
          )}
          <Combobox
            label="Unit of Measure"
            value={form.unit}
            onChange={(v) => setForm({ ...form, unit: v })}
            options={industry.units.map((v) => ({ value: v, label: v }))}
            allowClear={false}
          />
          <Input
            label="Cost Price (₦) *"
            type="number"
            value={form.unitCost}
            onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
          />
          <Input
            label="Selling Price (₦) *"
            type="number"
            value={form.sellingPrice}
            onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
          />
          <Input
            label="Wholesale Price (₦)"
            type="number"
            value={form.wholesalePrice}
            onChange={(e) =>
              setForm({ ...form, wholesalePrice: e.target.value })
            }
          />
          <Input
            label="Reorder Level"
            type="number"
            value={form.reorderLevel}
            onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
          />
          {industry.tracksExpiry && <Input
            label="Expiry Date"
            type="date"
            value={form.expiryDate}
            onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
          />}
          {industry.hasPrescription && <div className="col-span-full">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requiresPrescription}
                onChange={(e) =>
                  setForm({ ...form, requiresPrescription: e.target.checked })
                }
                className="w-4 h-4 rounded accent-indigo-600"
              />
              <span className="text-sm font-medium text-slate-700">
                Requires Prescription (POM)
              </span>
            </label>
          </div>}
        </div>
      </Modal>

      {/* ── Product Detail Drawer ────────────────────────────────────── */}
      <Drawer
        isOpen={!!detailProduct}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name ?? ""}
        subtitle={detailProduct?.genericName ?? ""}
      >
        {detailProduct && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
              <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-lg">
                {detailProduct.name.charAt(0)}
              </div>
              <div>
                <p className="font-bold text-slate-900">{detailProduct.name}</p>
                <p className="text-sm text-slate-500">
                  {detailProduct.category}
                </p>
                {detailProduct.requiresPrescription && (
                  <Badge variant="warning" className="text-xs mt-1">
                    POM
                  </Badge>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ...(industry.hasDosageDetails ? [["Generic Name", detailProduct.genericName ?? "—"], ["Dosage Form", detailProduct.form ?? "—"], ["Strength", detailProduct.strength ?? "—"]] : []),
                [industry.id === "electronics" ? "Brand / Manufacturer" : "Manufacturer", detailProduct.manufacturer ?? "—"],
                ["SKU", detailProduct.sku],
                ["Unit", detailProduct.unit],
              ].map(([label, val]) => (
                <div key={label} className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-400 mb-0.5">{label}</p>
                  <p className="text-sm font-semibold text-slate-900">{val}</p>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-xl border border-slate-100 p-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">
                Pricing
              </p>
              <div className="flex flex-col gap-2">
                {[
                  [
                    "Cost Price",
                    formatCurrency(
                      detailProduct.unitCost ?? detailProduct.costPrice,
                    ),
                  ],
                  ["Selling Price", formatCurrency(detailProduct.sellingPrice)],
                  [
                    "Wholesale Price",
                    formatCurrency(detailProduct.wholesalePrice ?? 0),
                  ],
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between text-sm">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-semibold text-slate-900">{val}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-100 p-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">
                Stock Config
              </p>
              <div className="flex flex-col gap-2">
                {[
                  ["Reorder Level", String(detailProduct.reorderLevel)],
                  [
                    "Max Stock Level",
                    String(detailProduct.maxStockLevel ?? "—"),
                  ],
                  ...(industry.hasPrescription ? [[
                    "Prescription Required",
                    detailProduct.requiresPrescription ? "Yes" : "No",
                  ]] : []),
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between text-sm">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-semibold text-slate-900">{val}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                icon={<Edit2 size={14} />}
                onClick={() => {
                  setDetailProduct(null);
                  openEdit(detailProduct);
                }}
              >
                Edit Product
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                icon={<Trash2 size={14} />}
                onClick={() => {
                  setDetailProduct(null);
                  setDeleteTarget(detailProduct);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      {/* ── Stock Adjustment Modal ───────────────────────────────────── */}
      <Modal
        isOpen={showAdjModal}
        onClose={() => {
          setShowAdjModal(false);
          setAdjForm(EMPTY_ADJ);
        }}
        title="Record Stock Adjustment"
        size="md"
        footer={
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setShowAdjModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdjSave} loading={adjSaving}>
              Record Adjustment
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Combobox
            label="Product *"
            value={adjForm.productId}
            onChange={(v) => setAdjForm({ ...adjForm, productId: v })}
            options={productList.map((p) => ({ value: p.id, label: p.name }))}
            placeholder="Search product…"
          />
          <Combobox
            label="Location *"
            value={adjForm.locationId}
            onChange={(v) => setAdjForm({ ...adjForm, locationId: v })}
            options={(MOCK_LOCATIONS )
              .filter((l) => l.isActive !== false)
              .map((l) => ({
                value: String(l.id),
                label: l.name,
              }))}
            placeholder="Search location…"
          />
          <Combobox
            label="Adjustment Type *"
            value={adjForm.type}
            onChange={(v) =>
              setAdjForm({
                ...adjForm,
                type: v as AdjustmentFormState["type"],
              })
            }
            options={[
              { value: "addition", label: "Addition (stock received)" },
              { value: "deduction", label: "Deduction (damaged/lost)" },
              { value: "correction", label: "Correction (count mismatch)" },
            ]}
            allowClear={false}
          />
          <Input
            label="Quantity *"
            type="number"
            value={adjForm.quantity}
            onChange={(e) =>
              setAdjForm({ ...adjForm, quantity: e.target.value })
            }
            placeholder="Enter quantity"
          />
          <Textarea
            label="Reason"
            value={adjForm.reason}
            onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
            placeholder="Reason for adjustment..."
            rows={3}
          />
        </div>
      </Modal>

      {/* ── Delete Confirm ───────────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
      />
    </div>
  );
}
