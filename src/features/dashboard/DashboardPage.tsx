import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  IndianRupee,
  TrendingUp,
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  Smartphone,
  Package,
  AlertTriangle,
  BookmarkCheck,
  Clock,
  Wrench,
  ShieldAlert,
  Sparkles,
  Plus,
  Download,
  ArrowRight,
  ScanBarcode,
  Repeat,
  Barcode,
  ShoppingBag,
} from 'lucide-react';
import { subDays, format, parseISO, isAfter } from 'date-fns';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import { Card, IntelligenceBadge, KPICard, PageHeader, StatusBadge } from '@/components/shared/UIPrimitives';
import { calculateInventoryAgeing, calculateReorderRecommendations, generateBusinessInsights } from '@/domain/intelligence';
import { formatDate, formatINR, formatNumber } from '@/utils/format';
import { downloadTablePDF } from '@/components/printing/PrintHelpers';
import { PAYMENT_METHOD_LABELS } from '@/config/constants';

const CHART_COLORS = ['#4F46E5', '#0891B2', '#7C3AED', '#15803D', '#B77917', '#DC3545'];

export function DashboardPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const [rangeDays, setRangeDays] = useState<number>(30);

  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const purchaseInvoices = useLiveQuery(() => db.purchaseInvoices.toArray(), []) || [];
  const purchaseOrders = useLiveQuery(() => db.purchaseOrders.toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) || [];
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const lots = useLiveQuery(() => db.inventoryLots.toArray(), []) || [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) || [];
  const serviceRequests = useLiveQuery(() => db.serviceRequests.toArray(), []) || [];
  const warrantyClaims = useLiveQuery(() => db.warrantyClaims.toArray(), []) || [];
  const supplierRMAs = useLiveQuery(() => db.supplierRMAs.toArray(), []) || [];
  const staff = useLiveQuery(() => db.staff.toArray(), []) || [];

  const activeBranchName = branchId === 'all' ? 'All Branches (Consolidated)' : branches.find((b) => b.id === branchId)?.name || 'Branch';

  const metrics = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const monthPrefix = todayStr.slice(0, 7);
    const cutoff = subDays(now, rangeDays);

    const matchB = (bid: string) => branchId === 'all' || bid === branchId;
    const validInv = invoices.filter((i) => i.paymentStatus !== 'void' && matchB(i.branchId));
    const rangeInv = validInv.filter((i) => isAfter(parseISO(i.date), cutoff));
    const todayInv = validInv.filter((i) => i.date.slice(0, 10) === todayStr);
    const monthInv = validInv.filter((i) => i.date.slice(0, 7) === monthPrefix);

    const todaySales = todayInv.reduce((s, i) => s + i.total, 0);
    const monthlyRevenue = monthInv.reduce((s, i) => s + i.total, 0);
    const grossProfit = rangeInv.reduce((s, i) => s + i.grossProfit, 0);
    const customerReceivables = validInv.reduce((s, i) => s + i.outstandingAmount, 0);
    const supplierPayables = purchaseInvoices.filter((p) => matchB(p.branchId)).reduce((s, p) => s + p.outstandingAmount, 0);

    const bDevices = devices.filter((d) => matchB(d.branchId));
    const availableDevices = bDevices.filter((d) => d.status === 'available').length;
    const reservedDevices = bDevices.filter((d) => d.status === 'reserved').length;
    const deviceValue = bDevices
      .filter((d) => ['available', 'reserved', 'refurbished'].includes(d.status))
      .reduce((s, d) => s + d.acquisitionCost, 0);
    const bLots = lots.filter((l) => matchB(l.branchId));
    const accUnits = bLots.reduce((s, l) => s + l.physicalQty, 0);
    const accValue = bLots.reduce((s, l) => s + l.physicalQty * l.avgCost, 0);

    const reorders = calculateReorderRecommendations({
      products,
      variants: [],
      brands,
      devices,
      lots,
      invoices,
      purchaseOrders,
      branchId,
    });

    const ageing = calculateInventoryAgeing({ devices, products, brands, branchId });
    const agedCount = ageing.summary['91-180'].count + ageing.summary['180+'].count;

    const bSrv = serviceRequests.filter((s) => matchB(s.branchId));
    const activeRepairs = bSrv.filter((s) => !['delivered', 'closed', 'cancelled', 'unrepairable'].includes(s.status)).length;
    const awaitingDiag = bSrv.filter((s) => s.status === 'awaiting_diagnosis').length;
    const awaitingParts = bSrv.filter((s) => s.status === 'awaiting_parts').length;
    const readyRepairs = bSrv.filter((s) => s.status === 'ready').length;
    const openClaims = warrantyClaims.filter((c) => matchB(c.branchId) && !['resolved', 'rejected'].includes(c.status)).length;
    const pendingRMA = supplierRMAs.filter((r) => matchB(r.branchId) && !['closed', 'rejected'].includes(r.status)).length;

    // Revenue & Profit Trend (grouped by week/bucket)
    const dailyMap = new Map<string, { label: string; revenue: number; profit: number }>();
    const steps = rangeDays <= 14 ? rangeDays : 10;
    const bucketSize = Math.max(1, Math.floor(rangeDays / steps));
    for (let i = steps - 1; i >= 0; i--) {
      const start = subDays(now, (i + 1) * bucketSize);
      const end = subDays(now, i * bucketSize);
      const key = format(end, 'dd MMM');
      const bucketInvs = validInv.filter((inv) => {
        const d = parseISO(inv.date);
        return isAfter(d, start) && !isAfter(d, end);
      });
      dailyMap.set(key, {
        label: key,
        revenue: Math.round(bucketInvs.reduce((s, x) => s + x.total, 0) / 100),
        profit: Math.round(bucketInvs.reduce((s, x) => s + x.grossProfit, 0) / 100),
      });
    }

    // Brand Sales
    const brandSalesMap = new Map<string, number>();
    for (const inv of rangeInv) {
      for (const l of inv.lines) {
        brandSalesMap.set(l.brandName, (brandSalesMap.get(l.brandName) || 0) + l.lineTotal);
      }
    }
    const brandSales = Array.from(brandSalesMap.entries())
      .map(([name, val]) => ({ name, value: Math.round(val / 100) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    // Payment Mode Distribution
    const payMap = new Map<string, number>();
    for (const p of payments.filter((x) => x.direction === 'inbound' && matchB(x.branchId))) {
      payMap.set(p.method, (payMap.get(p.method) || 0) + p.amount);
    }
    const paymentDist = Array.from(payMap.entries()).map(([method, val]) => ({
      name: PAYMENT_METHOD_LABELS[method] || method,
      value: Math.round(val / 100),
    }));

    // Branch Comparison
    const branchComp = branches.map((b) => {
      const bInvs = invoices.filter((i) => i.paymentStatus !== 'void' && i.branchId === b.id);
      return {
        name: b.shortName,
        revenue: Math.round(bInvs.reduce((s, x) => s + x.total, 0) / 100),
        profit: Math.round(bInvs.reduce((s, x) => s + x.grossProfit, 0) / 100),
      };
    });

    const insights = generateBusinessInsights({
      products,
      brands,
      categories,
      devices,
      lots,
      invoices,
      purchaseOrders,
      serviceRequests,
      warrantyClaims,
      branches,
      staff,
      branchId,
    });

    return {
      todaySales,
      todayCount: todayInv.length,
      monthlyRevenue,
      monthCount: monthInv.length,
      grossProfit,
      rangeCount: rangeInv.length,
      customerReceivables,
      supplierPayables,
      availableDevices,
      activeImeis: bDevices.length,
      accUnits,
      invValue: deviceValue + accValue,
      lowStockCount: reorders.length,
      reservedDevices,
      agedCount,
      activeRepairs,
      awaitingDiag,
      awaitingParts,
      readyRepairs,
      openClaims,
      pendingRMA,
      trendData: Array.from(dailyMap.values()),
      brandSales,
      paymentDist,
      branchComp,
      insights,
      recentInvoices: validInv.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    };
  }, [invoices, purchaseInvoices, purchaseOrders, products, brands, categories, devices, lots, payments, serviceRequests, warrantyClaims, supplierRMAs, branches, staff, branchId, rangeDays]);

  const handleDownloadReport = () => {
    downloadTablePDF(
      'Executive Dashboard Briefing',
      ['Invoice', 'Date', 'Branch', 'Total', 'Profit', 'Status'],
      metrics.recentInvoices.map((i) => [
        i.invoiceNo,
        formatDate(i.date),
        branches.find((b) => b.id === i.branchId)?.shortName || i.branchId,
        formatINR(i.total),
        formatINR(i.grossProfit),
        i.paymentStatus,
      ]),
      'leo-dashboard-briefing.pdf',
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Smart Retail Overview"
        subtitle={`${activeBranchName} • ${formatDate(new Date().toISOString(), 'EEEE, dd MMMM yyyy')}`}
        badge={<IntelligenceBadge />}
        actions={
          <>
            <select
              value={rangeDays}
              onChange={(e) => setRangeDays(Number(e.target.value))}
              className="h-9 px-2.5 rounded-lg border border-input bg-card text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
              <option value={120}>Last 120 Days</option>
            </select>
            <button onClick={handleDownloadReport} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-medium">
              <Download className="w-3.5 h-3.5" /> Report PDF
            </button>
            <Link to="/products" className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-medium">
              <Plus className="w-3.5 h-3.5" /> Add Product
            </Link>
            <Link to="/pos" className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium shadow-sm">
              <Receipt className="w-3.5 h-3.5" /> Create Sale
            </Link>
          </>
        }
      />

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <KPICard label="Today's Sales" value={formatINR(metrics.todaySales, true)} subtext={`${metrics.todayCount} invoice(s) today`} icon={IndianRupee} accent="primary" to="/invoices" />
        <KPICard label="Monthly Revenue" value={formatINR(metrics.monthlyRevenue, true)} subtext={`${metrics.monthCount} bills this month`} icon={TrendingUp} accent="intelligence" to="/analytics/sales" />
        <KPICard label={`Gross Profit (${rangeDays}d)`} value={formatINR(metrics.grossProfit, true)} subtext="Ex-tax net estimate" icon={Sparkles} accent="success" to="/analytics/profitability" />
        <KPICard label={`Invoices (${rangeDays}d)`} value={formatNumber(metrics.rangeCount)} subtext="Finalized demo bills" icon={Receipt} accent="violet" to="/invoices" />
        <KPICard label="Customer Receivables" value={formatINR(metrics.customerReceivables, true)} subtext="Open invoice balances" icon={ArrowDownLeft} accent="warning" to="/receivables" />
        <KPICard label="Supplier Payables" value={formatINR(metrics.supplierPayables, true)} subtext="Open purchase dues" icon={ArrowUpRight} accent="danger" to="/payables" />
      </div>

      {/* AI Intelligence Panel */}
      <div className="intelligence-panel border border-cyan-500/30 rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground leading-tight">LEO Retail Intelligence Insights</h2>
              <p className="text-xs text-muted-foreground">Calculated live from your local IndexedDB sales, stock, repair, and warranty records</p>
            </div>
          </div>
          <Link to="/intelligence" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline">
            Open Intelligence Workspace <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {metrics.insights.slice(0, 6).map((ins) => (
            <Link
              key={ins.id}
              to={ins.link}
              className="bg-card/90 border border-border rounded-lg p-3.5 hover:border-cyan-500/50 transition-all flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <StatusBadge status={ins.priority} />
                <span className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-300">{ins.metric}</span>
              </div>
              <div>
                <div className="font-semibold text-[13px] text-foreground leading-snug">{ins.title}</div>
                <p className="text-[11.5px] text-muted-foreground mt-1 line-clamp-2">{ins.reason}</p>
              </div>
              <div className="text-[11px] font-medium text-primary flex items-center gap-1">
                {ins.suggestedAction.slice(0, 48)}{ins.suggestedAction.length > 48 ? '…' : ''} <ArrowRight className="w-3 h-3 shrink-0" />
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Revenue & Gross Profit Trend" subtitle={`Aggregated over last ${rangeDays} days (₹)`} className="lg:col-span-2">
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.trendData}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0891B2" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0891B2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#4F46E5" fill="url(#revGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="profit" name="Gross Profit" stroke="#0891B2" fill="url(#profGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Payment Mode Distribution" subtitle="Inbound collections by method">
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={metrics.paymentDist} dataKey="value" nameKey="name" cx="50%" cy="46%" innerRadius={55} outerRadius={85} paddingAngle={2}>
                  {metrics.paymentDist.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Inventory & Service Pulse */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Inventory Pulse" subtitle="Live device & accessory valuation">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Available Devices', val: metrics.availableDevices, icon: Smartphone, to: '/devices' },
              { label: 'Active IMEI/Serial', val: metrics.activeImeis, icon: ScanBarcode, to: '/devices' },
              { label: 'Accessory Units', val: formatNumber(metrics.accUnits), icon: Package, to: '/warehouses' },
              { label: 'Stock Cost Value', val: formatINR(metrics.invValue, true), icon: IndianRupee, to: '/analytics/inventory' },
              { label: 'Low-Stock Alerts', val: metrics.lowStockCount, icon: AlertTriangle, to: '/reorder' },
              { label: 'Ageing > 90 Days', val: metrics.agedCount, icon: Clock, to: '/analytics/inventory' },
            ].map((item) => (
              <Link key={item.label} to={item.to} className="p-3 rounded-lg bg-surface-secondary/70 border border-border hover:border-primary/40 transition-colors">
                <item.icon className="w-4 h-4 text-primary mb-1.5" />
                <div className="font-kpi text-lg font-bold tabular-nums text-foreground">{item.val}</div>
                <div className="text-[11px] text-muted-foreground">{item.label}</div>
              </Link>
            ))}
          </div>
        </Card>

        <Card title="Service & Warranty Queue" subtitle="Customer-owned device repairs & claims">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Active Repair Jobs', val: metrics.activeRepairs, icon: Wrench, to: '/service-requests' },
              { label: 'Awaiting Diagnosis', val: metrics.awaitingDiag, icon: Clock, to: '/service-requests' },
              { label: 'Awaiting Parts', val: metrics.awaitingParts, icon: Package, to: '/spare-parts' },
              { label: 'Ready to Collect', val: metrics.readyRepairs, icon: BookmarkCheck, to: '/service-requests' },
              { label: 'Open Warranty Claims', val: metrics.openClaims, icon: ShieldAlert, to: '/warranty-claims' },
              { label: 'Pending Supplier RMA', val: metrics.pendingRMA, icon: Repeat, to: '/supplier-rma' },
            ].map((item) => (
              <Link key={item.label} to={item.to} className="p-3 rounded-lg bg-surface-secondary/70 border border-border hover:border-cyan-500/40 transition-colors">
                <item.icon className="w-4 h-4 text-intelligence mb-1.5" />
                <div className="font-kpi text-lg font-bold tabular-nums text-foreground">{item.val}</div>
                <div className="text-[11px] text-muted-foreground">{item.label}</div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* Brand Sales & Branch Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Top Brand Performance" subtitle={`Sales value over last ${rangeDays} days (₹)`}>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.brandSales} layout="vertical" margin={{ left: 12 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={76} />
                <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
                <Bar dataKey="value" name="Sales" fill="#4F46E5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Branch Revenue & Profit Comparison" subtitle="Consolidated across all 3 showrooms (₹)">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.branchComp}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`} />
                <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="revenue" name="Revenue" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="profit" name="Gross Profit" fill="#0891B2" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Quick Actions & Recent Invoices */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card title="Quick Actions" subtitle="Jump straight into daily showroom workflows">
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'New Mobile Sale', to: '/pos', icon: Receipt },
              { label: 'Add Product', to: '/products', icon: Plus },
              { label: 'Register IMEI', to: '/devices', icon: ScanBarcode },
              { label: 'Purchase Order', to: '/purchase-orders', icon: ShoppingBag },
              { label: 'Device Exchange', to: '/exchange', icon: Repeat },
              { label: 'Service Ticket', to: '/service-requests', icon: Wrench },
              { label: 'Reorder AI', to: '/reorder', icon: Sparkles },
              { label: 'Print Barcode', to: '/barcodes', icon: Barcode },
            ].map((a) => (
              <Link
                key={a.label}
                to={a.to}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-border bg-background hover:bg-secondary hover:border-primary/40 text-xs font-medium transition-colors"
              >
                <a.icon className="w-4 h-4 text-primary shrink-0" />
                <span className="truncate">{a.label}</span>
              </Link>
            ))}
          </div>
        </Card>

        <Card title="Recent Sales Invoices" subtitle="Latest finalized showroom bills" className="xl:col-span-2" actions={<Link to="/invoices" className="text-xs text-primary font-medium hover:underline">View All</Link>}>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="text-left py-2 pr-3 font-semibold">Invoice</th>
                  <th className="text-left py-2 px-3 font-semibold">Date</th>
                  <th className="text-left py-2 px-3 font-semibold">Branch</th>
                  <th className="text-right py-2 px-3 font-semibold">Total</th>
                  <th className="text-center py-2 pl-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {metrics.recentInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface-secondary/50">
                    <td className="py-2 pr-3 font-mono text-xs font-medium">{inv.invoiceNo}</td>
                    <td className="py-2 px-3 text-xs text-muted-foreground">{formatDate(inv.date)}</td>
                    <td className="py-2 px-3 text-xs">{branches.find((b) => b.id === inv.branchId)?.shortName || '—'}</td>
                    <td className="py-2 px-3 text-right font-semibold tabular-nums">{formatINR(inv.total)}</td>
                    <td className="py-2 pl-3 text-center"><StatusBadge status={inv.paymentStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
