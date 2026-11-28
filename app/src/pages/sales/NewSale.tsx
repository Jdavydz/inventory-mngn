import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  ShoppingBag,
  Minus,
  Plus,
  X,
  Tag,
  Receipt,
  ChevronRight,
} from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Combobox } from "../../components/ui/Combobox";
import { formatCurrency } from "../../utils/helpers";
import {
  useProducts,
  useStock,
  useCustomers,
  useLocations,
  useCreateSale,
} from "../../hooks/useApi";
import { useAuthStore } from "../../store/authStore";
import { useToast } from "../../hooks/useToast";
import api from "../../lib/api";
import type { Product, ProductVariant } from "../../types";

interface CartItem {
  key: string;
  productId: string;
  productVariantId?: string;
  productName: string;
  sku: string;
  price: number;
  qty: number;
  maxQty: number;
}

export default function NewSale() {
  const navigate = useNavigate();
  const toast = useToast();
  const currentUser = useAuthStore((s) => s.user);
  const isScoped =
    !!currentUser?.locationId &&
    currentUser?.role !== "super_admin" &&
    currentUser?.role !== "administrator";
  const [search, setSearch] = useState("");
  const [scanBusy, setScanBusy] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [locationId, setLocationId] = useState(
    isScoped ? String(currentUser!.locationId) : "",
  );
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [discount, setDiscount] = useState(0);
  const [amountPaid, setAmountPaid] = useState<number | "">("");
  const [processing, setProcessing] = useState(false);
  const [note, setNote] = useState("");

  const { data: products = [] } = useProducts();
  const { data: stockItems = [] } = useStock();
  const { data: customers = [] } = useCustomers();
  const { data: locations = [] } = useLocations();
  const createSaleMut = useCreateSale();

  const filteredProducts = (() => {
    const query = search.trim().toLowerCase();
    return products.flatMap((product) => [
      { product, variant: undefined as ProductVariant | undefined },
      ...(product.variants ?? []).map((variant) => ({ product, variant })),
    ]).filter(({ product, variant }) => !query || [product.name, product.genericName, product.sku, product.barcode, variant?.name, variant?.sku, variant?.barcode].some((value) => value?.toLowerCase().includes(query))).slice(0, query ? 12 : 8);
  })();

  const getStockQty = (productId: string, variantId?: string) => {
    return (stockItems )
      .filter((s) => s.productId === productId && String(s.productVariantId ?? "") === String(variantId ?? "") && String(s.locationId) === String(locationId))
      .reduce((a: number, s) => a + s.availableQuantity, 0);
  };

  const addToCart = (product: Product, variant?: ProductVariant) => {
    const key = `${product.id}:${variant?.id ?? "base"}`;
    const maxQty = getStockQty(product.id, variant?.id);
    const existing = cart.find((c) => c.key === key);
    if (existing) {
      if (existing.qty >= maxQty) return;
      setCart(
        cart.map((c) =>
          c.key === key ? { ...c, qty: c.qty + 1 } : c,
        ),
      );
    } else {
      const customer = (customers ).find((c) => c.id === customerId);
      const customerPrice =
        (customer?.type === "wholesale"
          ? product.wholesalePrice
          : product.sellingPrice) ?? product.sellingPrice;
      const price = variant?.sellingPrice ?? customerPrice;
      setCart([
        ...cart,
        {
          key,
          productId: product.id,
          productVariantId: variant?.id,
          productName: `${product.name}${variant ? ` · ${variant.name}` : ""}`,
          sku: variant?.sku ?? product.sku,
          price,
          qty: 1,
          maxQty,
        },
      ]);
    }
  };

  const scanBarcode = async () => {
    const barcode = search.trim();
    if (!barcode || !locationId || scanBusy) return;
    setScanBusy(true);
    try {
      const { data } = await api.get("/inventory/barcode", { params: { barcode, location_id: locationId } });
      const foundProduct = products.find((product) => String(product.id) === String(data.data.product.id));
      if (!foundProduct) {
        toast.error("Product found, but it is not in the current product list. Refresh and scan again.");
        return;
      }
      const foundVariant = (foundProduct.variants ?? []).find((variant) => String(variant.id) === String(data.data.variant?.id));
      const locationStock = (data.data.stock ?? []).filter((stock: { location_id?: string | number; quantity?: number }) => String(stock.location_id) === String(locationId)).reduce((sum: number, stock: { quantity?: number }) => sum + Number(stock.quantity ?? 0), 0);
      if (locationStock < 1) {
        toast.error("This item has no available stock at the selected location.");
        return;
      }
      addToCart(foundProduct, foundVariant);
      setSearch("");
    } catch {
      toast.error("No product matches that barcode or SKU at this location.");
    } finally {
      setScanBusy(false);
    }
  };

  const updateQty = (key: string, qty: number) => {
    if (qty <= 0) {
      setCart(cart.filter((c) => c.key !== key));
      return;
    }
    setCart(
      cart.map((c) =>
        c.key === key ? { ...c, qty: Math.min(qty, c.maxQty) } : c,
      ),
    );
  };

  const subtotal = cart.reduce((a, c) => a + c.price * c.qty, 0);
  const discountAmt = (subtotal * discount) / 100;
  const total = subtotal - discountAmt;

  const handleCheckout = async () => {
    if (cart.length === 0 || !locationId) return;
    if (paymentMethod === "credit" && !customerId) {
      toast.error("Select a customer before recording a credit sale.");
      return;
    }
    setProcessing(true);
    try {
      const effectiveAmountPaid = amountPaid === "" ? total : amountPaid;
      await createSaleMut.mutateAsync({
        customerId: customerId || null,
        locationId,
        paymentMethod,
        discount,
        amountPaid: effectiveAmountPaid,
        notes: note,
        items: cart.map((c) => ({
          productId: c.productId,
          productVariantId: c.productVariantId,
          quantity: c.qty,
          unitPrice: c.price,
        })),
      });
      navigate("/sales");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 animate-fade-in h-full">
      {/* Header */}
      <div className="flex items-center gap-4 justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/sales")}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
          >
            <ChevronRight size={18} className="rotate-180" />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900">New Sale</h2>
            <p className="text-sm text-slate-500">
              Process a new sales transaction
            </p>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 flex-1">
        {/* Product search */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          {/* Customer & search bar */}
          <div className="grid sm:grid-cols-3 gap-3">
            <Combobox
              label="Customer (optional)"
              value={customerId}
              onChange={setCustomerId}
              options={[
                { value: "", label: "Walk-in Customer" },
                ...customers.map((c) => ({
                  value: c.id,
                  label: `${c.name} (${c.type})`,
                })),
              ]}
              placeholder="Search customer…"
            />
            <Combobox
              label="Location *"
              value={locationId}
              onChange={setLocationId}
              disabled={isScoped}
              options={
                isScoped
                  ? (locations )
                      .filter(
                        (l) => String(l.id) === String(currentUser!.locationId),
                      )
                      .map((l) => ({ value: String(l.id), label: l.name }))
                  : (locations )
                      .filter((l) => l.isActive !== false)
                      .map((l) => ({
                        value: String(l.id),
                        label: l.name,
                      }))
              }
              placeholder="Search location…"
            />
            <Combobox
              label="Payment Method"
              value={paymentMethod}
              onChange={setPaymentMethod}
              options={[
                { value: "cash", label: "Cash" },
                { value: "card", label: "POS/Card" },
                { value: "transfer", label: "Bank Transfer" },
                { value: "credit", label: "Credit (Store Account)" },
              ]}
              allowClear={false}
            />
          </div>

          <Card padding="none">
            <div className="p-3 border-b border-slate-100">
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Scan barcode or search product, SKU, or variant..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void scanBarcode(); } }}
                  autoFocus
                  className="w-full pl-9 pr-3 h-9 rounded-xl bg-slate-50 border border-slate-200 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 max-h-[340px] overflow-y-auto">
              {filteredProducts.map(({ product, variant }) => {
                const stock = getStockQty(product.id, variant?.id);
                const key = `${product.id}:${variant?.id ?? "base"}`;
                const inCart = cart.find((c) => c.key === key);
                const customer = (customers ).find(
                  (c) => c.id === customerId,
                );
                const price =
                  (customer?.type === "wholesale"
                    ? product.wholesalePrice
                    : product.sellingPrice) ?? product.sellingPrice;
                const itemPrice = variant?.sellingPrice ?? price;
                return (
                  <button
                    key={key}
                    onClick={() => addToCart(product, variant)}
                    disabled={stock === 0}
                    className={`relative text-left p-3 rounded-xl border transition-all hover:scale-[1.01] ${
                      stock === 0
                        ? "opacity-50 cursor-not-allowed border-slate-100 bg-slate-50"
                        : inCart
                          ? "border-indigo-300 bg-indigo-50"
                          : "border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 bg-white"
                    }`}
                  >
                    {inCart && (
                      <span className="absolute top-2 right-2 w-5 h-5 bg-indigo-600 text-white text-xs rounded-full flex items-center justify-center font-bold">
                        {inCart.qty}
                      </span>
                    )}
                    <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center mb-2">
                      <ShoppingBag size={14} className="text-indigo-600" />
                    </div>
                    <p className="text-xs font-semibold text-slate-900 leading-tight mb-1 line-clamp-2">
                      {product.name}{variant ? ` · ${variant.name}` : ""}
                    </p>
                    <p className="text-xs text-slate-500 mb-1.5">
                      {product.form}
                    </p>
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-indigo-600">
                        {formatCurrency(itemPrice)}
                      </p>
                      <span
                        className={`text-xs ${stock <= 20 ? "text-amber-600" : "text-slate-400"}`}
                      >
                        {stock === 0 ? "Out" : `${stock} left`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Cart */}
        <div className="flex flex-col">
          <Card padding="none" className="flex flex-col h-full">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center">
                  <Receipt size={14} className="text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">Cart</h3>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  className="text-xs text-red-500 hover:text-red-600"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 px-4 gap-2 text-slate-400">
                  <ShoppingBag size={32} className="opacity-30" />
                  <p className="text-sm text-center">
                    Click a product to add to cart
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-50">
                  {cart.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {item.productName}
                        </p>
                        <p className="text-xs text-slate-500">{item.sku}</p>
                        <p className="text-xs font-bold text-indigo-600 mt-0.5">
                          {formatCurrency(item.price * item.qty)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() =>
                            updateQty(item.key, item.qty - 1)
                          }
                          className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-red-100 flex items-center justify-center text-slate-600 hover:text-red-600 transition-colors"
                        >
                          <Minus size={11} />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold text-slate-900">
                          {item.qty}
                        </span>
                        <button
                          onClick={() =>
                            updateQty(item.key, item.qty + 1)
                          }
                          disabled={item.qty >= item.maxQty}
                          className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-indigo-100 flex items-center justify-center text-slate-600 hover:text-indigo-600 transition-colors disabled:opacity-40"
                        >
                          <Plus size={11} />
                        </button>
                        <button
                          onClick={() =>
                            setCart(
                              cart.filter(
                                (c) => c.key !== item.key,
                              ),
                            )
                          }
                          className="w-6 h-6 rounded-lg hover:bg-red-50 flex items-center justify-center text-slate-300 hover:text-red-500 transition-colors ml-1"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="border-t border-slate-100 p-4 space-y-3">
              <div className="flex justify-between text-sm text-slate-600">
                <span>Subtotal</span>
                <span className="font-medium">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Tag size={13} className="text-slate-400" />
                  <span>Discount</span>
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={discount}
                    onChange={(e) =>
                      setDiscount(
                        Math.min(100, Math.max(0, Number(e.target.value))),
                      )
                    }
                    className="w-14 h-7 text-center text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                  <span className="text-sm text-slate-500">%</span>
                </div>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-sm text-emerald-600">
                  <span>Discount ({discount}%)</span>
                  <span>- {formatCurrency(discountAmt)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-900">Total</span>
                <span className="text-xl font-extrabold text-indigo-600">
                  {formatCurrency(total)}
                </span>
              </div>
              <textarea
                placeholder="Add a note (optional)..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 resize-none"
              />
              <Input
                label="Amount Received"
                type="number"
                min={0}
                step={0.01}
                placeholder={formatCurrency(total)}
                value={amountPaid === "" ? "" : String(amountPaid)}
                onChange={(e) =>
                  setAmountPaid(
                    e.target.value === "" ? "" : parseFloat(e.target.value),
                  )
                }
              />
              {amountPaid !== "" && Number(amountPaid) >= total && (
                <div className="flex justify-between text-sm text-emerald-600 font-medium">
                  <span>Change</span>
                  <span>{formatCurrency(Number(amountPaid) - total)}</span>
                </div>
              )}
              <Button
                className="w-full"
                onClick={handleCheckout}
                loading={processing}
                disabled={cart.length === 0 || !locationId}
              >
                Complete Sale · {formatCurrency(total)}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
