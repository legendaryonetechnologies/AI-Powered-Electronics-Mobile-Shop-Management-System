import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { Plus, Printer } from 'lucide-react';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import { Card, Modal, PageHeader, SimpleDataTable, StatusBadge } from '@/components/shared/UIPrimitives';
import { BarcodeCanvas } from '@/components/printing/PrintHelpers';
import { formatDate, formatINR, toPaise, uid } from '@/utils/format';

export function ProductsPage() {
  const { hasPermission } = useAppStore();
  const canViewCost = hasPermission('view_cost');
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) || [];
  const variants = useLiveQuery(() => db.variants.toArray(), []) || [];
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const lots = useLiveQuery(() => db.inventoryLots.toArray(), []) || [];

  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', sku: '', model: '', brandId: 'br-samsung', categoryId: 'cat-android', cost: '12000', price: '15999', warranty: '12', tracking: 'imei' as 'imei' | 'serial' | 'quantity' });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim()) {
      toast.error('Product name and SKU are required.');
      return;
    }
    const now = new Date().toISOString();
    await db.products.add({
      id: uid(),
      sku: form.sku.trim().toUpperCase(),
      barcode: `890199${Date.now().toString().slice(-7)}`,
      name: form.name.trim(),
      brandId: form.brandId,
      model: form.model || form.sku,
      categoryId: form.categoryId,
      description: `${form.name} (Demonstration entry)`,
      releaseYear: 2026,
      trackingType: form.tracking,
      taxRatePercent: 18,
      warrantyMonths: Number(form.warranty) || 12,
      supplierId: 'sup-1',
      discountEligible: true,
      serviceEligible: form.tracking !== 'quantity',
      specs: {},
      purchaseCost: toPaise(Number(form.cost) || 0),
      sellingPrice: toPaise(Number(form.price) || 0),
      mrp: toPaise((Number(form.price) || 0) * 1.15),
      thumbnail: products[0]?.thumbnail || '',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    toast.success('Electronics product added.');
    setOpen(false);
    setForm({ name: '', sku: '', model: '', brandId: 'br-samsung', categoryId: 'cat-android', cost: '12000', price: '15999', warranty: '12', tracking: 'imei' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Electronics Products"
        subtitle="Master catalogue with category-specific tracking (IMEI, Serial, Quantity)"
        actions={<button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium"><Plus className="w-3.5 h-3.5" /> Add Product</button>}
      />
      <SimpleDataTable
        data={products}
        exportFilename="leo-products.csv"
        searchKeys={(p) => `${p.name} ${p.sku} ${p.model} ${brandMap.get(p.brandId) || ''}`}
        columns={[
          { key: 'thumb', label: 'Img', render: (p) => <img src={p.thumbnail} alt="" className="w-9 h-9 rounded object-contain" /> },
          { key: 'sku', label: 'SKU', sortValue: (p) => p.sku, render: (p) => <span className="font-mono text-xs">{p.sku}</span> },
          { key: 'name', label: 'Product', sortValue: (p) => p.name, render: (p) => <div><div className="font-semibold text-xs">{p.name}</div><div className="text-[10.5px] text-muted-foreground">{p.model}</div></div> },
          { key: 'brand', label: 'Brand', render: (p) => brandMap.get(p.brandId) || '—' },
          { key: 'cat', label: 'Category', render: (p) => <span className="text-xs text-muted-foreground">{catMap.get(p.categoryId) || '—'}</span> },
          { key: 'tracking', label: 'Tracking', render: (p) => <span className="font-mono text-[11px] uppercase px-2 py-0.5 rounded bg-secondary">{p.trackingType}</span> },
          { key: 'vars', label: 'Variants', align: 'center', render: (p) => variants.filter((v) => v.productId === p.id).length },
          ...(canViewCost ? [{ key: 'cost', label: 'Cost', align: 'right' as const, sortValue: (p: any) => p.purchaseCost, render: (p: any) => formatINR(p.purchaseCost) }] : []),
          { key: 'price', label: 'Selling Price', align: 'right', sortValue: (p) => p.sellingPrice, render: (p) => <span className="font-semibold">{formatINR(p.sellingPrice)}</span> },
          {
            key: 'stock', label: 'Avail. Stock', align: 'right',
            render: (p) => p.trackingType === 'quantity'
              ? lots.filter((l) => l.productId === p.id && l.condition === 'new').reduce((s, l) => s + Math.max(0, l.physicalQty - l.reservedQty), 0)
              : devices.filter((d) => d.productId === p.id && d.status === 'available').length,
          },
          { key: 'warranty', label: 'Warranty', render: (p) => `${p.warrantyMonths}m` },
          { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.isActive ? 'active' : 'closed'} /> },
        ]}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Add Electronics Product">
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="font-medium">Product Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
            <div><label className="font-medium">SKU *</label><input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="LEO-MOB-0099" className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background font-mono" /></div>
            <div><label className="font-medium">Brand</label><select value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background">{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
            <div><label className="font-medium">Category</label><select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="font-medium">Tracking Type</label><select value={form.tracking} onChange={(e) => setForm({ ...form, tracking: e.target.value as any })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background"><option value="imei">IMEI Tracked</option><option value="serial">Serial Tracked</option><option value="quantity">Quantity (Bulk)</option></select></div>
            <div><label className="font-medium">Model Number</label><input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
            <div><label className="font-medium">Acquisition Cost (₹)</label><input type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
            <div><label className="font-medium">Selling Price (₹)</label><input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 rounded-lg border border-border">Cancel</button>
            <button type="submit" className="h-9 px-4 rounded-lg bg-primary text-primary-foreground font-medium">Save Product</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function BrandsCategoriesPage() {
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) || [];
  return (
    <div className="space-y-5">
      <PageHeader title="Brands & Categories" subtitle="Hierarchical electronics taxonomy & illustrative brand masters (not official affiliations)" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SimpleDataTable
          data={brands}
          pageSize={10}
          exportFilename="leo-brands.csv"
          columns={[
            { key: 'code', label: 'Code', render: (b) => <span className="font-mono text-xs">{b.code}</span> },
            { key: 'name', label: 'Brand', sortValue: (b) => b.name, render: (b) => <span className="font-semibold">{b.name}</span> },
            { key: 'cats', label: 'Categories', render: (b) => <span className="text-xs text-muted-foreground">{b.categories.join(', ')}</span> },
            { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.isActive ? 'active' : 'closed'} /> },
          ]}
        />
        <SimpleDataTable
          data={categories}
          pageSize={10}
          exportFilename="leo-categories.csv"
          columns={[
            { key: 'name', label: 'Category', sortValue: (c) => c.name, render: (c) => <span className="font-semibold">{c.name}</span> },
            { key: 'group', label: 'Group', render: (c) => <span className="text-xs text-muted-foreground">{c.parentGroup}</span> },
            { key: 'trk', label: 'Tracking', render: (c) => <span className="font-mono text-[11px] uppercase">{c.defaultTracking}</span> },
            { key: 'war', label: 'Warranty', align: 'center', render: (c) => `${c.defaultWarrantyMonths}m` },
            { key: 'tax', label: 'Tax', align: 'right', render: (c) => `${c.defaultTaxRate}%` },
          ]}
        />
      </div>
    </div>
  );
}

export function VariantsPage() {
  const variants = useLiveQuery(() => db.variants.toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const pMap = useMemo(() => new Map(products.map((p) => [p.id, p.name])), [products]);
  return (
    <div className="space-y-4">
      <PageHeader title="Product Variants" subtitle="Independent RAM, storage, color, and edition SKUs" />
      <SimpleDataTable
        data={variants}
        exportFilename="leo-variants.csv"
        columns={[
          { key: 'sku', label: 'Variant SKU', render: (v) => <span className="font-mono text-xs">{v.sku}</span> },
          { key: 'prod', label: 'Product', render: (v) => pMap.get(v.productId) || '—' },
          { key: 'name', label: 'Configuration', render: (v) => <span className="font-medium">{v.name}</span> },
          { key: 'price', label: 'Selling Price', align: 'right', render: (v) => formatINR(v.sellingPrice) },
          { key: 'reorder', label: 'Reorder Level', align: 'center', render: (v) => v.reorderLevel },
          { key: 'lead', label: 'Lead Time', align: 'center', render: (v) => `${v.leadTimeDays}d` },
          { key: 'status', label: 'Status', render: (v) => <StatusBadge status={v.isActive ? 'active' : 'closed'} /> },
        ]}
      />
    </div>
  );
}

export function DevicesRegistryPage() {
  const { selectedBranchId, activeStaffName } = useAppStore();
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const warehouses = useLiveQuery(() => db.warehouses.toArray(), []) || [];
  const pMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const bMap = useMemo(() => new Map(branches.map((b) => [b.id, b.shortName])), [branches]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ productId: 'p-1', imei1: '', serial: '', branchId: 'br-erode' });

  const filtered = useMemo(
    () =>
      devices.filter((d) => {
        if (selectedBranchId !== 'all' && d.branchId !== selectedBranchId) return false;
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        return true;
      }),
    [devices, selectedBranchId, statusFilter],
  );

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const idVal = form.imei1.trim() || form.serial.trim();
    if (!idVal) {
      toast.error('Enter a demonstration IMEI or serial reference.');
      return;
    }
    const dup = devices.find((d) => (form.imei1 && d.imei1 === form.imei1.trim()) || (form.serial && d.serialNumber === form.serial.trim()));
    if (dup) {
      toast.error(`Duplicate identifier blocked! Already registered as ${dup.deviceCode}.`);
      return;
    }
    const prod = pMap.get(form.productId);
    const wh = warehouses.find((w) => w.branchId === form.branchId) || warehouses[0];
    const now = new Date().toISOString();
    const devId = uid();
    await db.devices.add({
      id: devId,
      deviceCode: `DEV-${Date.now().toString().slice(-5)}`,
      imei1: form.imei1.trim() || undefined,
      serialNumber: form.serial.trim() || undefined,
      productId: form.productId,
      variantId: `${form.productId}-v1`,
      acquisitionCost: prod?.purchaseCost || 0,
      branchId: form.branchId,
      warehouseId: wh?.id || 'wh-erode-main',
      receivedDate: now,
      warrantyMonths: prod?.warrantyMonths || 12,
      warrantyStatus: 'not_started',
      status: 'available',
      condition: 'new',
    });
    await db.stockMovements.add({
      id: uid(),
      movementRef: `MOV-${Date.now().toString().slice(-5)}`,
      timestamp: now,
      productId: form.productId,
      deviceId: devId,
      deviceRef: idVal,
      qty: 1,
      fromLocation: 'Manual Demo Registration',
      toLocation: wh?.name || 'Main Warehouse',
      type: 'purchase_receipt',
      referenceDoc: 'REG-MANUAL',
      branchId: form.branchId,
      staffName: activeStaffName,
    });
    toast.success(`Registered unique device ${idVal}`);
    setOpen(false);
    setForm({ productId: 'p-1', imei1: '', serial: '', branchId: 'br-erode' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="IMEI & Serial-Number Registry"
        subtitle="Individual physical device traceability with duplicate-identifier protection (fictional demo IDs)"
        actions={
          <>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 px-2.5 rounded-lg border border-input bg-card text-xs">
              <option value="all">All Statuses</option>
              {['available', 'reserved', 'sold', 'in_transit', 'damaged', 'refurbished', 'under_repair', 'supplier_rma'].map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium">
              <Plus className="w-3.5 h-3.5" /> Register Device
            </button>
          </>
        }
      />
      <SimpleDataTable
        data={filtered}
        exportFilename="leo-device-registry.csv"
        searchPlaceholder="Search IMEI, serial, device code..."
        searchKeys={(d) => `${d.deviceCode} ${d.imei1 || ''} ${d.serialNumber || ''} ${pMap.get(d.productId)?.name || ''}`}
        columns={[
          { key: 'code', label: 'Device ID', render: (d) => <span className="font-mono text-xs font-semibold">{d.deviceCode}</span> },
          { key: 'ref', label: 'Demo IMEI / Serial', render: (d) => <span className="font-mono text-xs text-cyan-700 dark:text-cyan-300">{d.imei1 || d.serialNumber}</span> },
          { key: 'prod', label: 'Product', render: (d) => pMap.get(d.productId)?.name || '—' },
          { key: 'branch', label: 'Branch', render: (d) => bMap.get(d.branchId) || '—' },
          { key: 'cond', label: 'Condition', render: (d) => <span className="capitalize text-xs">{d.condition}</span> },
          { key: 'date', label: 'Received', render: (d) => formatDate(d.receivedDate) },
          { key: 'cost', label: 'Acq. Cost', align: 'right', sortValue: (d) => d.acquisitionCost, render: (d) => formatINR(d.acquisitionCost) },
          { key: 'status', label: 'Status', render: (d) => <StatusBadge status={d.status} /> },
        ]}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Register Physical Device (Demo)">
        <form onSubmit={handleRegister} className="space-y-3 text-xs">
          <div><label className="font-medium">Product</label><select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background">{products.filter((p) => p.trackingType !== 'quantity').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div><label className="font-medium">Demonstration IMEI (Unique)</label><input value={form.imei1} onChange={(e) => setForm({ ...form, imei1: e.target.value })} placeholder="009990009999999" className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background font-mono" /></div>
          <div><label className="font-medium">OR Serial Number</label><input value={form.serial} onChange={(e) => setForm({ ...form, serial: e.target.value })} placeholder="SN-DEMO-12345" className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background font-mono" /></div>
          <div><label className="font-medium">Branch</label><select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background">{branches.map((b) => <option key={b.id} value={b.id}>{b.shortName}</option>)}</select></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 rounded-lg border border-border">Cancel</button>
            <button type="submit" className="h-9 px-4 rounded-lg bg-primary text-primary-foreground font-medium">Register</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function BarcodesPage() {
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);
  const [selectedId, setSelectedId] = useState<string>('p-1');
  const item = products.find((p) => p.id === selectedId) || products[0];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Barcode & Label Management"
        subtitle="Generate CODE128 labels locally using JsBarcode (no cost or customer data encoded)"
        actions={<button onClick={() => window.print()} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium no-print"><Printer className="w-3.5 h-3.5" /> Print Labels</button>}
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Select Product Label" className="no-print">
          <div className="space-y-1.5 max-h-96 overflow-y-auto">
            {products.map((p) => (
              <button key={p.id} onClick={() => setSelectedId(p.id)} className={`w-full text-left px-3 py-2 rounded-lg text-xs border transition-colors ${p.id === item?.id ? 'bg-primary/10 border-primary font-semibold' : 'border-transparent hover:bg-secondary'}`}>
                <div>{p.name}</div>
                <div className="font-mono text-[10.5px] text-muted-foreground">{p.barcode}</div>
              </button>
            ))}
          </div>
        </Card>
        <Card title="Printable Label Preview" className="lg:col-span-2">
          {item && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="bg-white text-slate-900 border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center text-center">
                  <div className="text-[11px] font-bold uppercase tracking-wider">{brandMap.get(item.brandId)} • LEO Smart Retail</div>
                  <div className="text-xs font-semibold mt-0.5">{item.name}</div>
                  <div className="text-sm font-bold my-1">{formatINR(item.sellingPrice)}</div>
                  <BarcodeCanvas value={item.barcode} height={44} width={1.5} />
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5">SKU: {item.sku}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export function WarehousesPage() {
  const warehouses = useLiveQuery(() => db.warehouses.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const lots = useLiveQuery(() => db.inventoryLots.toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const bMap = new Map(branches.map((b) => [b.id, b.shortName]));
  const pMap = new Map(products.map((p) => [p.id, p.name]));

  return (
    <div className="space-y-4">
      <PageHeader title="Warehouse Inventory" subtitle="Multi-branch warehouses & bulk accessory lot quantities" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {warehouses.map((w) => (
          <div key={w.id} className="bg-card border border-border rounded-xl p-4">
            <div className="text-[11px] font-mono text-primary font-semibold">{w.code}</div>
            <div className="font-heading font-semibold text-sm mt-1">{w.name}</div>
            <div className="text-xs text-muted-foreground mt-1">{bMap.get(w.branchId)} • {w.type.replace(/_/g, ' ')}</div>
          </div>
        ))}
      </div>
      <SimpleDataTable
        data={lots}
        exportFilename="leo-bulk-inventory.csv"
        columns={[
          { key: 'batch', label: 'Batch', render: (l) => <span className="font-mono text-xs">{l.batchCode}</span> },
          { key: 'prod', label: 'Accessory / Product', render: (l) => pMap.get(l.productId) || '—' },
          { key: 'branch', label: 'Branch', render: (l) => bMap.get(l.branchId) || '—' },
          { key: 'phys', label: 'Physical', align: 'right', render: (l) => l.physicalQty },
          { key: 'res', label: 'Reserved', align: 'right', render: (l) => l.reservedQty },
          { key: 'avail', label: 'Available', align: 'right', render: (l) => <span className="font-semibold text-emerald-700 dark:text-emerald-400">{Math.max(0, l.physicalQty - l.reservedQty)}</span> },
          { key: 'cost', label: 'Avg Cost', align: 'right', render: (l) => formatINR(l.avgCost) },
          { key: 'cond', label: 'Condition', render: (l) => <StatusBadge status={l.condition === 'new' ? 'available' : l.condition} /> },
        ]}
      />
    </div>
  );
}

export function StockMovementsPage() {
  const movements = useLiveQuery(() => db.stockMovements.orderBy('timestamp').reverse().toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const pMap = new Map(products.map((p) => [p.id, p.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Stock Movement Ledger" subtitle="Complete chronological movement history across devices & bulk stock" />
      <SimpleDataTable
        data={movements}
        exportFilename="leo-stock-movements.csv"
        columns={[
          { key: 'ref', label: 'Ref', render: (m) => <span className="font-mono text-xs">{m.movementRef}</span> },
          { key: 'date', label: 'Date', render: (m) => formatDate(m.timestamp) },
          { key: 'prod', label: 'Product', render: (m) => pMap.get(m.productId) || '—' },
          { key: 'dev', label: 'Device Ref', render: (m) => <span className="font-mono text-[11px]">{m.deviceRef || 'Bulk'}</span> },
          { key: 'type', label: 'Type', render: (m) => <span className="text-xs capitalize">{m.type.replace(/_/g, ' ')}</span> },
          { key: 'qty', label: 'Qty', align: 'right', render: (m) => m.qty },
          { key: 'from', label: 'From', render: (m) => <span className="text-xs text-muted-foreground">{m.fromLocation}</span> },
          { key: 'to', label: 'To', render: (m) => <span className="text-xs">{m.toLocation}</span> },
          { key: 'doc', label: 'Doc', render: (m) => <span className="font-mono text-[11px]">{m.referenceDoc}</span> },
        ]}
      />
    </div>
  );
}

export function StockTransfersPage() {
  const transfers = useLiveQuery(() => db.stockTransfers.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const bMap = new Map(branches.map((b) => [b.id, b.shortName]));
  return (
    <div className="space-y-4">
      <PageHeader title="Inter-Branch Stock Transfers" subtitle="Track dispatched, in-transit, and received stock between showrooms" />
      <SimpleDataTable
        data={transfers}
        exportFilename="leo-transfers.csv"
        columns={[
          { key: 'no', label: 'Transfer No', render: (t) => <span className="font-mono text-xs font-semibold">{t.transferNo}</span> },
          { key: 'date', label: 'Date', render: (t) => formatDate(t.date) },
          { key: 'from', label: 'From', render: (t) => bMap.get(t.fromBranchId) || '—' },
          { key: 'to', label: 'To', render: (t) => bMap.get(t.toBranchId) || '—' },
          { key: 'items', label: 'Items', render: (t) => t.items.map((i) => `${i.qty}× ${i.productName}`).join(', ') },
          { key: 'staff', label: 'Staff', render: (t) => t.staffName },
          { key: 'status', label: 'Status', render: (t) => <StatusBadge status={t.status} /> },
        ]}
      />
    </div>
  );
}

export function StockAuditsPage() {
  const audits = useLiveQuery(() => db.stockAudits.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const bMap = new Map(branches.map((b) => [b.id, b.shortName]));
  return (
    <div className="space-y-4">
      <PageHeader title="Stock Audits" subtitle="Physical verification & discrepancy review prior to adjustment" />
      <SimpleDataTable
        data={audits}
        exportFilename="leo-stock-audits.csv"
        columns={[
          { key: 'no', label: 'Audit No', render: (a) => <span className="font-mono text-xs font-semibold">{a.auditNo}</span> },
          { key: 'date', label: 'Date', render: (a) => formatDate(a.date) },
          { key: 'branch', label: 'Branch', render: (a) => bMap.get(a.branchId) || '—' },
          { key: 'scope', label: 'Scope', render: (a) => a.categoryScope },
          { key: 'exp', label: 'Expected', align: 'right', render: (a) => a.expectedCount },
          { key: 'ver', label: 'Verified', align: 'right', render: (a) => a.verifiedCount },
          { key: 'miss', label: 'Missing', align: 'right', render: (a) => <span className={a.missingCount > 0 ? 'text-rose-600 font-semibold' : ''}>{a.missingCount}</span> },
          { key: 'val', label: 'Discrepancy', align: 'right', render: (a) => formatINR(a.discrepancyValue) },
          { key: 'status', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
        ]}
      />
    </div>
  );
}

export function DamagedStockPage() {
  const records = useLiveQuery(() => db.damageRecords.toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Damaged Stock & Dispositions" subtitle="Defective or handling-damaged inventory separated from sellable stock" />
      <SimpleDataTable
        data={records}
        exportFilename="leo-damaged-stock.csv"
        columns={[
          { key: 'ref', label: 'Ref', render: (r) => <span className="font-mono text-xs font-semibold">{r.ref}</span> },
          { key: 'date', label: 'Date', render: (r) => formatDate(r.date) },
          { key: 'prod', label: 'Product', render: (r) => r.productName },
          { key: 'dev', label: 'Device Ref', render: (r) => <span className="font-mono text-xs">{r.deviceRef || 'Bulk'}</span> },
          { key: 'cat', label: 'Damage Type', render: (r) => r.damageCategory },
          { key: 'val', label: 'Est. Value', align: 'right', render: (r) => formatINR(r.estimatedValue) },
          { key: 'disp', label: 'Disposition', render: (r) => <span className="capitalize text-xs">{r.disposition.replace(/_/g, ' ')}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}

export function RefurbishedStockPage() {
  const records = useLiveQuery(() => db.refurbishments.toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Refurbished Device Inventory" subtitle="Acquisition cost + spare parts + labor valuation separated from new devices" />
      <SimpleDataTable
        data={records}
        exportFilename="leo-refurbished-stock.csv"
        columns={[
          { key: 'ref', label: 'Ref', render: (r) => <span className="font-mono text-xs font-semibold">{r.ref}</span> },
          { key: 'model', label: 'Device', render: (r) => `${r.brand} ${r.model}` },
          { key: 'grade', label: 'Grade', align: 'center', render: (r) => <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold text-xs">Grade {r.finalGrade}</span> },
          { key: 'acq', label: 'Acq. Cost', align: 'right', render: (r) => formatINR(r.acquisitionCost) },
          { key: 'parts', label: 'Parts+Labor', align: 'right', render: (r) => formatINR(r.sparePartCost + r.laborCost) },
          { key: 'total', label: 'Total Cost', align: 'right', render: (r) => <span className="font-semibold">{formatINR(r.totalCost)}</span> },
          { key: 'sell', label: 'Resale Price', align: 'right', render: (r) => <span className="font-bold text-primary">{formatINR(r.sellingPrice)}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}

export function BundlesPage() {
  const bundles = useLiveQuery(() => db.bundles.toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const pMap = new Map(products.map((p) => [p.id, p.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Product Bundles & Combo Offers" subtitle="Component-linked combos preserving individual device warranties" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {bundles.map((b) => (
          <Card key={b.id} title={b.name} subtitle={`Code: ${b.code}`}>
            <p className="text-xs text-muted-foreground mb-3">{b.description}</p>
            <ul className="space-y-1.5 text-xs mb-4">
              {b.components.map((c, idx) => (
                <li key={idx} className="flex justify-between">
                  <span>{pMap.get(c.productId) || c.productId}</span>
                  <span className="font-mono font-semibold">×{c.qty}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between pt-3 border-t border-border">
              <span className="font-kpi text-lg font-bold text-primary">{formatINR(b.bundlePrice)}</span>
              <StatusBadge status={b.isActive ? 'active' : 'closed'} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
