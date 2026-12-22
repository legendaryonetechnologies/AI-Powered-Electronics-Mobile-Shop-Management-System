import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Search, Smartphone, Users, Receipt, ScanBarcode, Wrench, FileText, Building2 } from 'lucide-react';
import { db } from '@/database/db';
import { NAV_GROUPS } from '@/config/constants';
import { useAppStore } from '@/stores/appStore';

export function CommandPalette() {
  const navigate = useNavigate();
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const [query, setQuery] = useState('');

  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  const services = useLiveQuery(() => db.serviceRequests.toArray(), []) || [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      }
      if (e.key === 'Escape' && open) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = NAV_GROUPS.flatMap((g) => g.items).filter((p) => !q || p.label.toLowerCase().includes(q)).slice(0, 6);
    if (!q) {
      return { pages, products: products.slice(0, 4), devices: [], customers: [], invoices: [], suppliers: [], services: [] };
    }
    return {
      pages,
      products: products.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode.includes(q)).slice(0, 5),
      devices: devices.filter((d) => d.deviceCode.toLowerCase().includes(q) || (d.imei1 || '').includes(q) || (d.serialNumber || '').toLowerCase().includes(q)).slice(0, 5),
      customers: customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q) || c.code.toLowerCase().includes(q)).slice(0, 4),
      invoices: invoices.filter((i) => i.invoiceNo.toLowerCase().includes(q)).slice(0, 4),
      suppliers: suppliers.filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)).slice(0, 3),
      services: services.filter((s) => s.ticketNo.toLowerCase().includes(q) || s.model.toLowerCase().includes(q)).slice(0, 3),
    };
  }, [query, products, devices, customers, invoices, suppliers, services]);

  if (!open) return null;

  const go = (path: string) => {
    navigate(path);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-start justify-center pt-[10vh] px-4" onClick={() => setOpen(false)}>
      <div className="w-full max-w-2xl bg-card border border-border rounded-xl shadow-2xl overflow-hidden animate-fade-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border">
          <Search className="w-4 h-4 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, IMEI/serial, customers, invoices, repair tickets, pages..."
            className="flex-1 bg-transparent text-sm outline-none text-foreground placeholder:text-muted-foreground"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground font-mono">ESC</kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {results.pages.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Pages</div>
              {results.pages.map((p) => (
                <button key={p.path} onClick={() => go(p.path)} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-secondary text-sm text-left">
                  <FileText className="w-4 h-4 text-primary" />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          )}

          {results.products.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Products</div>
              {results.products.map((p) => (
                <button key={p.id} onClick={() => go('/products')} className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-secondary text-sm text-left">
                  <span className="flex items-center gap-2.5 truncate">
                    <Smartphone className="w-4 h-4 text-intelligence" />
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span className="text-xs font-mono text-muted-foreground">{p.sku}</span>
                </button>
              ))}
            </div>
          )}

          {results.devices.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">IMEI &amp; Serial Devices</div>
              {results.devices.map((d) => (
                <button key={d.id} onClick={() => go('/devices')} className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-secondary text-sm text-left">
                  <span className="flex items-center gap-2.5">
                    <ScanBarcode className="w-4 h-4 text-violet-500" />
                    <span className="font-mono text-xs">{d.imei1 || d.serialNumber || d.deviceCode}</span>
                  </span>
                  <span className="text-xs capitalize text-muted-foreground">{d.status}</span>
                </button>
              ))}
            </div>
          )}

          {results.customers.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Customers</div>
              {results.customers.map((c) => (
                <button key={c.id} onClick={() => go('/customers')} className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-secondary text-sm text-left">
                  <span className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-emerald-600" />
                    <span>{c.name}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{c.phone}</span>
                </button>
              ))}
            </div>
          )}

          {results.invoices.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Sales Invoices</div>
              {results.invoices.map((i) => (
                <button key={i.id} onClick={() => go('/invoices')} className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-secondary text-sm text-left">
                  <span className="flex items-center gap-2.5">
                    <Receipt className="w-4 h-4 text-primary" />
                    <span className="font-mono text-xs">{i.invoiceNo}</span>
                  </span>
                  <span className="text-xs capitalize text-muted-foreground">{i.paymentStatus}</span>
                </button>
              ))}
            </div>
          )}

          {results.suppliers.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Suppliers</div>
              {results.suppliers.map((s) => (
                <button key={s.id} onClick={() => go('/suppliers')} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-secondary text-sm text-left">
                  <Building2 className="w-4 h-4 text-amber-600" />
                  <span>{s.name}</span>
                </button>
              ))}
            </div>
          )}

          {results.services.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Repair Tickets</div>
              {results.services.map((s) => (
                <button key={s.id} onClick={() => go('/service-requests')} className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-secondary text-sm text-left">
                  <span className="flex items-center gap-2.5">
                    <Wrench className="w-4 h-4 text-orange-600" />
                    <span>{s.ticketNo} — {s.model}</span>
                  </span>
                  <span className="text-xs capitalize text-muted-foreground">{s.status}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
