import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import {
  Search,
  ShoppingCart,
  Trash2,
  Sparkles,
  CheckCircle2,
  ScanBarcode,
  Plus,
  Printer,
} from 'lucide-react';
import { db } from '@/database/db';
import { postSmartPOSSale } from '@/database/transactions';
import { useAppStore } from '@/stores/appStore';
import { calculateInvoiceTotals, calculateLineItem } from '@/domain/pricing';
import { recommendAccessoriesForProduct } from '@/domain/intelligence';
import { Card, IntelligenceBadge, Modal, PageHeader } from '@/components/shared/UIPrimitives';
import { downloadInvoicePDF } from '@/components/printing/PrintHelpers';
import type { PaymentMethod, Product, SalesInvoice, SalesLineItem } from '@/types';
import { formatINR, toPaise, uid } from '@/utils/format';

export function SmartPOSPage() {
  const { selectedBranchId, activeRole, activeStaffName } = useAppStore();
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const effectiveBranchId = selectedBranchId === 'all' ? branches[0]?.id || 'br-erode' : selectedBranchId;

  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) || [];
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const lots = useLiveQuery(() => db.inventoryLots.toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const compatibilities = useLiveQuery(() => db.compatibilities.toArray(), []) || [];
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const exchanges = useLiveQuery(() => db.deviceExchanges.toArray(), []) || [];
  const advances = useLiveQuery(() => db.advances.toArray(), []) || [];

  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [cart, setCart] = useState<SalesLineItem[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('upi');
  const [splitCash, setSplitCash] = useState<string>('');
  const [exchangeId, setExchangeId] = useState('');
  const [advanceId, setAdvanceId] = useState('');
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null);
  const [completedInvoice, setCompletedInvoice] = useState<SalesInvoice | null>(null);
  const [posting, setPosting] = useState(false);

  const selectedCustomerId = customerId || customers[0]?.id || '';

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.isActive) return false;
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (!q) return true;
      const matchesBasic =
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        (brandMap.get(p.brandId) || '').toLowerCase().includes(q);
      const matchesImei = devices.some(
        (d) =>
          d.productId === p.id &&
          d.status === 'available' &&
          ((d.imei1 || '').includes(q) || (d.serialNumber || '').toLowerCase().includes(q)),
      );
      return matchesBasic || matchesImei;
    });
  }, [products, search, catFilter, brandMap, devices]);

  const getProductStock = (p: Product) => {
    if (p.trackingType === 'imei' || p.trackingType === 'serial') {
      return devices.filter(
        (d) =>
          d.productId === p.id &&
          d.branchId === effectiveBranchId &&
          (d.status === 'available' || d.status === 'refurbished'),
      ).length;
    }
    return lots
      .filter((l) => l.productId === p.id && l.branchId === effectiveBranchId && l.condition === 'new')
      .reduce((s, l) => s + Math.max(0, l.physicalQty - l.reservedQty), 0);
  };

  const addBulkProduct = (p: Product) => {
    const avail = getProductStock(p);
    if (avail <= 0) {
      toast.error(`No stock available in this branch for ${p.name}`);
      return;
    }
    const existing = cart.find((l) => l.productId === p.id && !l.deviceId);
    if (existing) {
      if (existing.qty + 1 > avail) {
        toast.warning(`Only ${avail} unit(s) available.`);
        return;
      }
      const nextQty = existing.qty + 1;
      const calc = calculateLineItem({
        unitPrice: existing.unitPrice,
        unitCost: existing.unitCost,
        qty: nextQty,
        discountAmount: existing.discountAmount,
        taxRatePercent: existing.taxRatePercent,
      });
      setCart((c) => c.map((l) => (l.id === existing.id ? { ...l, qty: nextQty, taxAmount: calc.taxAmount, lineTotal: calc.lineTotal } : l)));
    } else {
      const calc = calculateLineItem({
        unitPrice: p.sellingPrice,
        unitCost: p.purchaseCost,
        qty: 1,
        taxRatePercent: p.taxRatePercent,
      });
      setCart((c) => [
        ...c,
        {
          id: uid(),
          productId: p.id,
          productName: p.name,
          variantName: 'Standard',
          sku: p.sku,
          brandName: brandMap.get(p.brandId) || 'Generic',
          trackingType: p.trackingType,
          qty: 1,
          unitCost: p.purchaseCost,
          unitPrice: p.sellingPrice,
          discountAmount: 0,
          taxRatePercent: p.taxRatePercent,
          taxAmount: calc.taxAmount,
          lineTotal: calc.lineTotal,
          warrantyMonths: p.warrantyMonths,
        },
      ]);
    }
    toast.success(`Added ${p.name}`);
  };

  const addTrackedDevice = (p: Product, deviceId: string, ref: string, cost: number) => {
    if (cart.some((l) => l.deviceId === deviceId)) {
      toast.error('This physical device is already in the cart.');
      return;
    }
    const calc = calculateLineItem({
      unitPrice: p.sellingPrice,
      unitCost: cost,
      qty: 1,
      taxRatePercent: p.taxRatePercent,
    });
    setCart((c) => [
      ...c,
      {
        id: uid(),
        productId: p.id,
        productName: p.name,
        variantName: 'Tracked Unit',
        sku: p.sku,
        brandName: brandMap.get(p.brandId) || 'Generic',
        trackingType: p.trackingType,
        deviceId,
        deviceRef: ref,
        qty: 1,
        unitCost: cost,
        unitPrice: p.sellingPrice,
        discountAmount: 0,
        taxRatePercent: p.taxRatePercent,
        taxAmount: calc.taxAmount,
        lineTotal: calc.lineTotal,
        warrantyMonths: p.warrantyMonths,
      },
    ]);
    setPickerProduct(null);
    toast.success(`Allocated ${ref}`);
  };

  const handleProductClick = (p: Product) => {
    if (p.trackingType === 'imei' || p.trackingType === 'serial') {
      setPickerProduct(p);
    } else {
      addBulkProduct(p);
    }
  };

  const lastTrackedProduct = useMemo(() => {
    const trackedLine = [...cart].reverse().find((l) => l.trackingType === 'imei' || l.trackingType === 'serial');
    return trackedLine ? products.find((p) => p.id === trackedLine.productId) : undefined;
  }, [cart, products]);

  const accessoryRecs = useMemo(() => {
    if (!lastTrackedProduct) return [];
    return recommendAccessoriesForProduct({
      selectedProduct: lastTrackedProduct,
      products,
      compatibilities,
      devices,
      lots,
      invoices,
      branchId: effectiveBranchId,
    }).filter((r) => !cart.some((l) => l.productId === r.accessory.id));
  }, [lastTrackedProduct, products, compatibilities, devices, lots, invoices, effectiveBranchId, cart]);

  const availableExchanges = exchanges.filter((e) => !e.creditUsed && e.status === 'credit_available');
  const availableAdvances = advances.filter((a) => a.customerId === selectedCustomerId && a.availableBalance > 0);
  const selectedExc = availableExchanges.find((e) => e.id === exchangeId);
  const selectedAdv = availableAdvances.find((a) => a.id === advanceId);

  const totals = useMemo(() => {
    return calculateInvoiceTotals({
      lines: cart,
      exchangeCredit: selectedExc?.approvedValue || 0,
      advanceApplied: selectedAdv?.availableBalance || 0,
      paidAmount: 0,
    });
  }, [cart, selectedExc, selectedAdv]);

  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      toast.error('Add at least one product to complete the sale.');
      return;
    }
    if (!selectedCustomerId) {
      toast.error('Select a customer.');
      return;
    }
    setPosting(true);
    try {
      const cashPart = splitCash ? toPaise(Number(splitCash)) : 0;
      const paymentsList: Array<{ method: PaymentMethod; amount: number }> = [];
      if (cashPart > 0 && cashPart < totals.payableAmount) {
        paymentsList.push({ method: 'cash', amount: cashPart });
        paymentsList.push({ method: payMethod, amount: totals.payableAmount - cashPart });
      } else {
        paymentsList.push({ method: payMethod, amount: totals.payableAmount });
      }

      const inv = await postSmartPOSSale({
        customerId: selectedCustomerId,
        branchId: effectiveBranchId,
        salespersonId: 'st-9',
        staffName: activeStaffName,
        role: activeRole,
        lines: cart,
        exchangeCreditId: selectedExc?.id,
        advanceId: selectedAdv?.id,
        advanceAmount: selectedAdv?.availableBalance,
        payments: paymentsList,
      });

      setCompletedInvoice(inv);
      setCart([]);
      setExchangeId('');
      setAdvanceId('');
      setSplitCash('');
      toast.success(`Invoice ${inv.invoiceNo} finalized! Warranty & stock movement recorded.`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to finalize sale.');
    } finally {
      setPosting(false);
    }
  };

  const pickerDevices = pickerProduct
    ? devices.filter(
        (d) =>
          d.productId === pickerProduct.id &&
          d.branchId === effectiveBranchId &&
          (d.status === 'available' || d.status === 'refurbished'),
      )
    : [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Smart Electronics POS"
        subtitle={`Branch: ${branches.find((b) => b.id === effectiveBranchId)?.shortName || effectiveBranchId} • Physical IMEI/Serial validation enabled`}
        badge={<IntelligenceBadge label="Compatibility AI Active" />}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Product & IMEI Search */}
        <div className="xl:col-span-5 space-y-3">
          <Card>
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Scan barcode, search product, SKU, or IMEI..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[{ id: 'all', name: 'All' }, ...categories.slice(0, 8)].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCatFilter(c.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                      catFilter === c.id
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-border hover:bg-secondary'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3 max-h-[540px] overflow-y-auto pr-1">
              {filteredProducts.slice(0, 24).map((p) => {
                const stock = getProductStock(p);
                return (
                  <button
                    key={p.id}
                    onClick={() => handleProductClick(p)}
                    disabled={stock <= 0}
                    className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border bg-background hover:border-primary/50 hover:bg-surface-secondary/50 text-left transition-all disabled:opacity-45"
                  >
                    <img src={p.thumbnail} alt={p.name} className="w-12 h-12 rounded-lg shrink-0 object-contain" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-foreground truncate">{p.name}</div>
                      <div className="text-[10.5px] text-muted-foreground truncate">
                        {brandMap.get(p.brandId)} • {p.trackingType.toUpperCase()}
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-xs font-bold text-primary tabular-nums">{formatINR(p.sellingPrice)}</span>
                        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${stock > 0 ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400' : 'bg-rose-500/12 text-rose-600'}`}>
                          {stock} left
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* CENTER PANEL: Cart & AI Accessory Suggestions */}
        <div className="xl:col-span-4 space-y-3">
          <Card title={`Selected Items (${cart.length})`} actions={cart.length > 0 && <button onClick={() => setCart([])} className="text-xs text-rose-600 hover:underline">Clear</button>}>
            {cart.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <ShoppingCart className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-xs">Select products or scan an IMEI/barcode to start billing.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {cart.map((line) => (
                  <div key={line.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">{line.productName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {line.brandName} • Qty {line.qty} • Tax {line.taxRatePercent}%
                      </div>
                      {line.deviceRef && (
                        <div className="text-[10.5px] font-mono text-cyan-700 dark:text-cyan-300 mt-0.5 flex items-center gap-1">
                          <ScanBarcode className="w-3 h-3" /> {line.deviceRef}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-2">
                      <div>
                        <div className="text-xs font-bold tabular-nums">{formatINR(line.lineTotal)}</div>
                        <div className="text-[10px] text-muted-foreground">{line.warrantyMonths}m war.</div>
                      </div>
                      <button
                        onClick={() => setCart((c) => c.filter((x) => x.id !== line.id))}
                        className="p-1 rounded hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {accessoryRecs.length > 0 && (
            <div className="intelligence-panel border border-cyan-500/30 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                <Sparkles className="w-3.5 h-3.5" /> Compatible Accessories Suggested (Local AI)
              </div>
              {accessoryRecs.slice(0, 3).map((rec) => (
                <div key={rec.accessory.id} className="bg-card/90 border border-border rounded-lg p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{rec.accessory.name}</div>
                    <div className="text-[10.5px] text-muted-foreground line-clamp-1">{rec.reason}</div>
                    <div className="text-[11px] font-bold text-primary mt-0.5">{formatINR(rec.accessory.sellingPrice)} • {rec.availableStock} avail.</div>
                  </div>
                  <button
                    onClick={() => handleProductClick(rec.accessory)}
                    disabled={rec.availableStock <= 0}
                    className="h-7 px-2.5 rounded-md bg-cyan-600 hover:bg-cyan-700 text-white text-[11px] font-medium flex items-center gap-1 shrink-0 disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Checkout Summary */}
        <div className="xl:col-span-3">
          <Card title="Billing Summary" subtitle="Atomic IndexedDB transaction">
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Customer</label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setAdvanceId('');
                  }}
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background text-xs"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.city})
                    </option>
                  ))}
                </select>
              </div>

              {availableExchanges.length > 0 && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Apply Exchange Credit (Optional)</label>
                  <select
                    value={exchangeId}
                    onChange={(e) => setExchangeId(e.target.value)}
                    className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background text-xs"
                  >
                    <option value="">None</option>
                    {availableExchanges.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.exchangeNo} — {e.model} ({formatINR(e.approvedValue)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {availableAdvances.length > 0 && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Apply Customer Advance</label>
                  <select
                    value={advanceId}
                    onChange={(e) => setAdvanceId(e.target.value)}
                    className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background text-xs"
                  >
                    <option value="">None</option>
                    {availableAdvances.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.receiptNo} — {formatINR(a.availableBalance)} avail.
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2 border-t border-border space-y-1.5 text-xs">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums font-medium">{formatINR(totals.subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Demo Tax</span><span className="tabular-nums font-medium">{formatINR(totals.taxTotal)}</span></div>
                <div className="flex justify-between font-semibold text-sm pt-1.5 border-t border-border">
                  <span>Invoice Total</span>
                  <span className="tabular-nums">{formatINR(totals.total)}</span>
                </div>
                {totals.exchangeCreditApplied > 0 && (
                  <div className="flex justify-between text-cyan-700 dark:text-cyan-300">
                    <span>Exchange Credit</span>
                    <span className="tabular-nums">-{formatINR(totals.exchangeCreditApplied)}</span>
                  </div>
                )}
                {totals.advanceApplied > 0 && (
                  <div className="flex justify-between text-violet-700 dark:text-violet-300">
                    <span>Advance Applied</span>
                    <span className="tabular-nums">-{formatINR(totals.advanceApplied)}</span>
                  </div>
                )}
                <div className="flex justify-between font-heading font-bold text-base pt-2 border-t border-border text-primary">
                  <span>Net Payable</span>
                  <span className="tabular-nums">{formatINR(totals.payableAmount)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground">Primary Method</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background text-xs"
                  >
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="credit_card">Credit Card</option>
                    <option value="debit_card">Debit Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground">Split Cash (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background text-xs tabular-nums"
                  />
                </div>
              </div>

              <button
                onClick={handleCompleteSale}
                disabled={posting || cart.length === 0}
                className="w-full h-11 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 shadow disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {posting ? 'Posting Transaction...' : 'Complete Sale'}
              </button>
              <p className="text-[10.5px] text-center text-muted-foreground">
                DEMO MODE — No real payment is processed.
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Physical Device IMEI/Serial Picker Modal */}
      <Modal
        open={!!pickerProduct}
        onClose={() => setPickerProduct(null)}
        title={`Select Physical Device — ${pickerProduct?.name || ''}`}
      >
        <p className="text-xs text-muted-foreground mb-3">
          Tracked devices require assigning a specific available IMEI or serial number before invoicing.
        </p>
        {pickerDevices.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground">No available units in this branch.</div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {pickerDevices.map((d) => {
              const ref = d.imei1 || d.serialNumber || d.deviceCode;
              return (
                <button
                  key={d.id}
                  onClick={() => pickerProduct && addTrackedDevice(pickerProduct, d.id, ref, d.acquisitionCost)}
                  className="w-full p-3 rounded-lg border border-border hover:border-primary hover:bg-surface-secondary/60 flex items-center justify-between text-left transition-colors"
                >
                  <div>
                    <div className="font-mono text-xs font-semibold text-foreground">{ref}</div>
                    <div className="text-[11px] text-muted-foreground">
                      Code: {d.deviceCode} • Condition: <span className="capitalize">{d.condition}</span>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-primary">Allocate →</span>
                </button>
              );
            })}
          </div>
        )}
      </Modal>

      {/* Sale Success Modal */}
      <Modal
        open={!!completedInvoice}
        onClose={() => setCompletedInvoice(null)}
        title="Sale Finalized Successfully"
        size="sm"
      >
        {completedInvoice && (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <div>
              <div className="font-mono text-lg font-bold">{completedInvoice.invoiceNo}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Total: <strong>{formatINR(completedInvoice.total)}</strong> • Stock movement &amp; warranty created atomically.
              </p>
            </div>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() =>
                  downloadInvoicePDF(
                    completedInvoice,
                    customers.find((c) => c.id === completedInvoice.customerId),
                    branches.find((b) => b.id === completedInvoice.branchId),
                  )
                }
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-medium"
              >
                <Printer className="w-3.5 h-3.5" /> Download PDF Invoice
              </button>
              <button
                onClick={() => setCompletedInvoice(null)}
                className="h-9 px-4 rounded-lg border border-border text-xs font-medium hover:bg-secondary"
              >
                New Sale
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
