import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Scale, ShoppingCart, LayoutGrid, List, Search, X, Download } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import { Card, PageHeader } from '@/components/shared/UIPrimitives';
import { formatINR } from '@/utils/format';
import { downloadTablePDF } from '@/components/printing/PrintHelpers';

export function ProductCataloguePage() {
  const { selectedBranchId, compareProductIds, toggleCompareProduct } = useAppStore();
  const [search, setSearch] = useState('');
  const [brandId, setBrandId] = useState('all');
  const [catId, setCatId] = useState('all');
  const [view, setView] = useState<'grid' | 'table'>('grid');

  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) || [];
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const lots = useLiveQuery(() => db.inventoryLots.toArray(), []) || [];

  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const getStock = (pid: string, tracking: string) => {
    const matchB = (b: string) => selectedBranchId === 'all' || b === selectedBranchId;
    if (tracking === 'imei' || tracking === 'serial') {
      return devices.filter((d) => d.productId === pid && matchB(d.branchId) && d.status === 'available').length;
    }
    return lots.filter((l) => l.productId === pid && matchB(l.branchId) && l.condition === 'new').reduce((s, l) => s + Math.max(0, l.physicalQty - l.reservedQty), 0);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.isActive) return false;
      if (brandId !== 'all' && p.brandId !== brandId) return false;
      if (catId !== 'all' && p.categoryId !== catId) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (brandMap.get(p.brandId) || '').toLowerCase().includes(q);
    });
  }, [products, search, brandId, catId, brandMap]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Product Catalogue"
        subtitle="Internal showroom catalogue for assisted sales, specs lookup & side-by-side comparison"
        actions={
          <>
            <Link to="/comparison" className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-medium">
              <Scale className="w-3.5 h-3.5 text-primary" /> Compare ({compareProductIds.length}/4)
            </Link>
            <div className="flex rounded-lg border border-border overflow-hidden bg-card">
              <button onClick={() => setView('grid')} className={`p-2 ${view === 'grid' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`} aria-label="Grid view">
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setView('table')} className={`p-2 ${view === 'table' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`} aria-label="Table view">
                <List className="w-4 h-4" />
              </button>
            </div>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search models, SKU, brand..." className="w-full h-9 pl-9 pr-3 rounded-lg border border-input bg-background text-sm" />
          </div>
          <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className="h-9 px-2.5 rounded-lg border border-input bg-background text-xs">
            <option value="all">All Brands</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select value={catId} onChange={(e) => setCatId(e.target.value)} className="h-9 px-2.5 rounded-lg border border-input bg-background text-xs">
            <option value="all">All Categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </Card>

      {view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((p) => {
            const stock = getStock(p.id, p.trackingType);
            const compared = compareProductIds.includes(p.id);
            return (
              <div key={p.id} className="bg-card border border-border rounded-xl p-4 shadow-sm hover:border-primary/40 transition-all flex flex-col justify-between gap-3">
                <div>
                  <div className="aspect-[4/3] rounded-lg bg-surface-secondary/50 flex items-center justify-center overflow-hidden mb-3">
                    <img src={p.thumbnail} alt={p.name} className="h-28 w-28 object-contain" />
                  </div>
                  <div className="text-[11px] font-semibold text-primary uppercase tracking-wider">{brandMap.get(p.brandId)}</div>
                  <h3 className="font-heading font-semibold text-sm text-foreground mt-0.5">{p.name}</h3>
                  <div className="text-[11.5px] text-muted-foreground mt-1 line-clamp-2">
                    {[p.specs.ram, p.specs.storage, p.specs.displaySize, p.specs.battery, p.specs.powerRating].filter(Boolean).join(' • ') || catMap.get(p.categoryId)}
                  </div>
                </div>
                <div className="space-y-2.5 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <span className="font-kpi text-lg font-bold tabular-nums">{formatINR(p.sellingPrice)}</span>
                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${stock > 0 ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400' : 'bg-rose-500/12 text-rose-600'}`}>
                      {stock} in stock
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        if (!compared && compareProductIds.length >= 4) {
                          toast.warning('You can compare up to 4 products.');
                          return;
                        }
                        toggleCompareProduct(p.id);
                      }}
                      className={`flex-1 h-8 rounded-lg text-xs font-medium border transition-colors ${compared ? 'bg-cyan-600 text-white border-cyan-600' : 'border-border hover:bg-secondary'}`}
                    >
                      {compared ? 'Selected' : 'Compare'}
                    </button>
                    <Link to="/pos" className="flex-1 h-8 rounded-lg bg-primary text-primary-foreground text-xs font-medium flex items-center justify-center gap-1 hover:bg-primary-hover">
                      <ShoppingCart className="w-3 h-3" /> Bill
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="text-left py-2">Product</th>
                  <th className="text-left py-2 px-3">Brand</th>
                  <th className="text-left py-2 px-3">Category</th>
                  <th className="text-left py-2 px-3">SKU</th>
                  <th className="text-right py-2 px-3">Selling Price</th>
                  <th className="text-right py-2 pl-3">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-secondary/50">
                    <td className="py-2 font-medium">{p.name}</td>
                    <td className="py-2 px-3 text-xs">{brandMap.get(p.brandId)}</td>
                    <td className="py-2 px-3 text-xs text-muted-foreground">{catMap.get(p.categoryId)}</td>
                    <td className="py-2 px-3 font-mono text-xs">{p.sku}</td>
                    <td className="py-2 px-3 text-right font-semibold tabular-nums">{formatINR(p.sellingPrice)}</td>
                    <td className="py-2 pl-3 text-right tabular-nums">{getStock(p.id, p.trackingType)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export function ProductComparisonPage() {
  const { compareProductIds, toggleCompareProduct, clearCompareProducts } = useAppStore();
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);

  const selected = useMemo(() => {
    const ids = compareProductIds.length > 0 ? compareProductIds : products.slice(0, 3).map((p) => p.id);
    return products.filter((p) => ids.includes(p.id)).slice(0, 4);
  }, [compareProductIds, products]);

  const rows: Array<{ label: string; get: (p: (typeof products)[0]) => string }> = [
    { label: 'Brand', get: (p) => brandMap.get(p.brandId) || '—' },
    { label: 'Model', get: (p) => p.model },
    { label: 'Selling Price', get: (p) => formatINR(p.sellingPrice) },
    { label: 'Processor', get: (p) => p.specs.processor || '—' },
    { label: 'RAM', get: (p) => p.specs.ram || '—' },
    { label: 'Storage', get: (p) => p.specs.storage || '—' },
    { label: 'Display', get: (p) => [p.specs.displaySize, p.specs.displayType].filter(Boolean).join(' ') || '—' },
    { label: 'Battery', get: (p) => p.specs.battery || '—' },
    { label: 'Charging', get: (p) => [p.specs.chargingConnector, p.specs.chargingPower].filter(Boolean).join(' • ') || '—' },
    { label: 'Camera', get: (p) => p.specs.camera || '—' },
    { label: 'Connectivity', get: (p) => p.specs.connectivity || '—' },
    { label: 'Warranty', get: (p) => `${p.warrantyMonths} months (Demo)` },
  ];

  const handleExport = () => {
    downloadTablePDF(
      'Product Comparison Summary',
      ['Specification', ...selected.map((p) => p.name)],
      rows.map((r) => [r.label, ...selected.map(r.get)]),
      'leo-product-comparison.pdf',
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Intelligent Product Comparison"
        subtitle="Compare up to 4 electronics products side-by-side with illustrative specs"
        actions={
          <>
            <button onClick={clearCompareProducts} className="h-9 px-3 rounded-lg border border-border bg-card text-xs font-medium hover:bg-secondary">
              Reset Selection
            </button>
            <button onClick={handleExport} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium">
              <Download className="w-3.5 h-3.5" /> Export PDF
            </button>
          </>
        }
      />

      <Card title="Add Product to Compare">
        <div className="flex flex-wrap gap-2">
          {products.slice(0, 12).map((p) => {
            const active = selected.some((s) => s.id === p.id);
            return (
              <button
                key={p.id}
                onClick={() => toggleCompareProduct(p.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-background border-border hover:bg-secondary'}`}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-3 pr-4 text-xs uppercase text-muted-foreground w-44">Specification</th>
                {selected.map((p) => (
                  <th key={p.id} className="text-left py-3 px-4 min-w-[200px] align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <img src={p.thumbnail} alt={p.name} className="w-16 h-16 object-contain mb-2" />
                        <div className="font-heading font-bold text-sm text-foreground">{p.name}</div>
                        <div className="text-xs font-mono text-muted-foreground">{p.sku}</div>
                      </div>
                      <button onClick={() => toggleCompareProduct(p.id)} className="p-1 text-muted-foreground hover:text-rose-600">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => {
                const vals = selected.map(r.get);
                const differs = new Set(vals).size > 1;
                return (
                  <tr key={r.label} className={differs ? 'bg-cyan-500/5' : ''}>
                    <td className="py-2.5 pr-4 font-medium text-muted-foreground text-xs">{r.label}</td>
                    {vals.map((v, i) => (
                      <td key={i} className="py-2.5 px-4 font-medium text-foreground">{v}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
