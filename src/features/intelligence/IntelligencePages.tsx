import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Sparkles, Bot, Send, ArrowRight, PlusCircle } from 'lucide-react';
import { addDays } from 'date-fns';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import {
  calculateAccessoryAttachment,
  calculateDemandForecasts,
  calculateInventoryAgeing,
  calculateProductProfitability,
  calculateReorderRecommendations,
  generateBusinessInsights,
  recommendProductsByPreferences,
  runLocalAssistantQuery,
} from '@/domain/intelligence';
import { Card, IntelligenceBadge, KPICard, PageHeader, SimpleDataTable, StatusBadge } from '@/components/shared/UIPrimitives';
import type { AssistantMessage } from '@/types';
import { formatINR, toPaise, uid } from '@/utils/format';

function useIntelligenceData() {
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const variants = useLiveQuery(() => db.variants.toArray(), []) || [];
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) || [];
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const lots = useLiveQuery(() => db.inventoryLots.toArray(), []) || [];
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const purchaseOrders = useLiveQuery(() => db.purchaseOrders.toArray(), []) || [];
  const purchaseInvoices = useLiveQuery(() => db.purchaseInvoices.toArray(), []) || [];
  const serviceRequests = useLiveQuery(() => db.serviceRequests.toArray(), []) || [];
  const warrantyClaims = useLiveQuery(() => db.warrantyClaims.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const staff = useLiveQuery(() => db.staff.toArray(), []) || [];
  return { products, variants, brands, categories, devices, lots, invoices, purchaseOrders, purchaseInvoices, serviceRequests, warrantyClaims, branches, staff };
}

export function RetailIntelligencePage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const [catFilter, setCatFilter] = useState('all');

  const insights = useMemo(
    () => generateBusinessInsights({ ...data, branchId }),
    [data, branchId],
  );
  const filtered = insights.filter((i) => catFilter === 'all' || i.category === catFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="LEO Retail Intelligence"
        subtitle="Explainable rule-based & statistical insights calculated directly from local IndexedDB records"
        badge={<IntelligenceBadge />}
        actions={
          <Link to="/assistant" className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-cyan-600 text-white text-xs font-medium">
            <Bot className="w-3.5 h-3.5" /> Open AI Assistant
          </Link>
        }
      />

      <div className="flex flex-wrap gap-2">
        {['all', 'procurement', 'stock', 'attachment', 'service', 'profitability', 'business_health'].map((c) => (
          <button
            key={c}
            onClick={() => setCatFilter(c)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border capitalize transition-colors ${catFilter === c ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border hover:bg-secondary'}`}
          >
            {c.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((ins) => (
          <div key={ins.id} className="intelligence-panel border border-cyan-500/30 rounded-xl p-4 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge status={ins.priority} />
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">{ins.category.replace(/_/g, ' ')}</span>
                </div>
                <span className="font-mono text-xs font-bold text-cyan-700 dark:text-cyan-300">{ins.metric}</span>
              </div>
              <h3 className="font-heading text-base font-bold text-foreground">{ins.title}</h3>
              <div className="text-xs space-y-1 text-muted-foreground">
                <div><strong className="text-foreground">Observed:</strong> {ins.observed}</div>
                <div><strong className="text-foreground">Comparison:</strong> {ins.comparison}</div>
                <div><strong className="text-foreground">Reason:</strong> {ins.reason}</div>
                <div><strong className="text-foreground">Suggested Action:</strong> {ins.suggestedAction}</div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-cyan-500/20 text-xs">
              <span className="text-[10.5px] text-muted-foreground">Data quality: <strong className="capitalize">{ins.dataQuality}</strong></span>
              <Link to={ins.link} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                View Source Report <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AssistantPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'init',
      timestamp: new Date().toISOString(),
      role: 'assistant',
      content: 'Welcome to the **LEO AI Business Assistant** (Local Intelligence — Demo). Ask any supported question below to query live IndexedDB records deterministically.',
      followUps: ["What are today's sales?", "Show this month's revenue", 'Which products are low in stock?', 'Which mobile brand has the highest sales?', 'Which devices have been in stock for over 90 days?', 'Show pending repair jobs', 'Which repairs are overdue?', 'How many warranty claims are open?', 'Which branch has the highest revenue?', 'What is the outstanding customer balance?', 'What is the outstanding supplier balance?', 'Show top-selling accessories', 'Show upcoming purchase receipts'],
    },
  ]);

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const reply = runLocalAssistantQuery(clean, { ...data, branchId });
    setMessages((prev) => [...prev, { id: uid(), timestamp: new Date().toISOString(), role: 'user', content: clean }, reply]);
    setInput('');
  };

  return (
    <div className="space-y-4">
      <PageHeader title="AI Business Assistant" subtitle="Deterministic local natural-language intent routing over IndexedDB (no external AI API)" badge={<IntelligenceBadge />} />
      <Card>
        <div className="space-y-3 max-h-[58vh] overflow-y-auto pr-1 mb-4">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div className={m.role === 'user' ? 'max-w-[75%] rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm' : 'max-w-[90%] rounded-xl bg-surface-secondary border border-border px-4 py-3 text-sm space-y-2'}>
                <div className="whitespace-pre-line leading-relaxed">{m.content.replace(/\*\*(.*?)\*\*/g, '$1')}</div>
                {m.periodLabel && <div className="text-[11px] text-muted-foreground">{m.periodLabel}</div>}
                {m.dataRows && m.columns && m.dataRows.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-border bg-card">
                    <table className="w-full text-xs">
                      <thead><tr className="bg-surface-secondary">{m.columns.map((c) => <th key={c} className="px-2.5 py-1.5 text-left font-semibold">{c}</th>)}</tr></thead>
                      <tbody className="divide-y divide-border">{m.dataRows.map((row, i) => <tr key={i}>{m.columns!.map((c) => <td key={c} className="px-2.5 py-1.5">{String(row[c] ?? '')}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                )}
                {m.reportLink && <Link to={m.reportLink} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">{m.reportLabel || 'Open Report'} <ArrowRight className="w-3 h-3" /></Link>}
                {m.followUps && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {m.followUps.map((f) => <button key={f} onClick={() => send(f)} className="text-[11px] px-2.5 py-1 rounded-full bg-card border border-border hover:border-primary/50">{f}</button>)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a business question (e.g., What are today's sales?)..." className="flex-1 h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <button type="submit" className="h-10 px-4 rounded-lg bg-primary text-primary-foreground font-medium text-sm flex items-center gap-1.5"><Send className="w-4 h-4" /> Ask</button>
        </form>
      </Card>
    </div>
  );
}

export function ReorderRecommendationsPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const reorders = useMemo(() => calculateReorderRecommendations({ ...data, branchId }), [data, branchId]);

  const convertToReq = async (r: (typeof reorders)[0]) => {
    await db.purchaseRequisitions.add({
      id: uid(),
      reqNo: `PR-AI-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString(),
      requiredDate: addDays(new Date(), r.leadTimeDays).toISOString(),
      productId: r.productId,
      productName: r.productName,
      branchId: branchId === 'all' ? 'br-erode' : branchId,
      supplierId: r.supplierId,
      availableStock: r.availableStock,
      reservedQty: r.reservedQty,
      incomingQty: r.incomingQty,
      suggestedQty: r.suggestedQty,
      priority: r.priority,
      reason: r.reason,
      status: 'draft',
      source: 'intelligence',
    });
    toast.success(`Draft Purchase Requisition created for ${r.productName}`);
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Reorder Recommendations" subtitle="Formula: Reorder Point = Avg Daily Demand × Lead Time + Safety Stock" badge={<IntelligenceBadge />} />
      <SimpleDataTable
        data={reorders.map((r) => ({ ...r, id: r.productId }))}
        exportFilename="leo-reorder-recommendations.csv"
        columns={[
          { key: 'prod', label: 'Product', render: (r) => <div><div className="font-semibold text-xs">{r.productName}</div><div className="text-[10.5px] font-mono text-muted-foreground">{r.sku}</div></div> },
          { key: 'avg', label: 'Avg/Day', align: 'right', render: (r) => r.avgDailySales.toFixed(2) },
          { key: 'avail', label: 'Avail', align: 'right', render: (r) => r.availableStock },
          { key: 'inc', label: 'Incoming', align: 'right', render: (r) => r.incomingQty },
          { key: 'rop', label: 'ROP', align: 'right', render: (r) => r.reorderPoint },
          { key: 'cov', label: 'Coverage', align: 'right', render: (r) => r.coverageDays > 900 ? '90+d' : `${r.coverageDays}d` },
          { key: 'sugg', label: 'Suggested Qty', align: 'right', render: (r) => <span className="font-bold text-primary">{r.suggestedQty}</span> },
          { key: 'prio', label: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
          { key: 'act', label: 'Action', align: 'center', render: (r) => <button onClick={() => convertToReq(r)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-cyan-600 text-white text-[11px] font-medium"><PlusCircle className="w-3 h-3" /> Draft PR</button> },
        ]}
      />
    </div>
  );
}

export function DemandForecastPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const forecasts = useMemo(() => calculateDemandForecasts({ ...data, branchId }), [data, branchId]);
  return (
    <div className="space-y-4">
      <PageHeader title="Local Demand Forecast" subtitle="Illustrative 7/14/30-day planning estimates via Weighted Moving Average + clamped trend" badge={<IntelligenceBadge />} />
      <SimpleDataTable
        data={forecasts.map((f) => ({ ...f, id: f.productId }))}
        exportFilename="leo-demand-forecast.csv"
        columns={[
          { key: 'prod', label: 'Product', render: (f) => <div><div className="font-semibold text-xs">{f.productName}</div><div className="text-[10.5px] text-muted-foreground">{f.brandName} • {f.categoryName}</div></div> },
          { key: 'hist', label: '90d Sold', align: 'right', sortValue: (f) => f.historicalUnits, render: (f) => f.historicalUnits },
          { key: 'method', label: 'Method', render: (f) => <span className="text-xs text-muted-foreground">{f.method}</span> },
          { key: 'f7', label: 'Next 7d', align: 'right', render: (f) => f.forecast7d ?? '—' },
          { key: 'f14', label: 'Next 14d', align: 'right', render: (f) => f.forecast14d ?? '—' },
          { key: 'f30', label: 'Next 30d', align: 'right', render: (f) => (f.forecast30d !== null ? <span className="font-bold text-primary">{f.forecast30d}</span> : <span className="text-xs text-amber-600">Insufficient data</span>) },
          { key: 'trend', label: 'Trend', render: (f) => <StatusBadge status={f.trendDirection === 'rising' ? 'approved' : f.trendDirection === 'declining' ? 'pending' : 'open'} /> },
        ]}
      />
    </div>
  );
}

export function ProductRecommendationsPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const [budget, setBudget] = useState('35000');
  const [minRam, setMinRam] = useState('8');
  const [usage, setUsage] = useState<'everyday' | 'gaming' | 'photography' | 'student' | 'office'>('everyday');
  const [inStockOnly, setInStockOnly] = useState(true);

  const recs = useMemo(
    () =>
      recommendProductsByPreferences({
        products: data.products,
        brands: data.brands,
        devices: data.devices,
        lots: data.lots,
        branchId,
        criteria: {
          budgetMax: toPaise(Number(budget) || 50000),
          minRamGb: minRam ? Number(minRam) : undefined,
          usage,
          inStockOnly,
        },
      }),
    [data, branchId, budget, minRam, usage, inStockOnly],
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Smart Product Recommendation Engine" subtitle="Weighted deterministic matching against customer budget & specs (not benchmarks)" badge={<IntelligenceBadge />} />
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div><label className="font-medium">Max Budget (₹)</label><input type="number" value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">Minimum RAM (GB)</label><select value={minRam} onChange={(e) => setMinRam(e.target.value)} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background"><option value="">Any</option><option value="4">4 GB+</option><option value="6">6 GB+</option><option value="8">8 GB+</option><option value="12">12 GB+</option></select></div>
          <div><label className="font-medium">Intended Usage</label><select value={usage} onChange={(e) => setUsage(e.target.value as any)} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background"><option value="everyday">Everyday Use</option><option value="gaming">General Gaming</option><option value="photography">Photography</option><option value="student">Student Use</option><option value="office">Office Productivity</option></select></div>
          <div className="flex items-end pb-2"><label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} /> In-stock only</label></div>
        </div>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {recs.map((r) => (
          <Card key={r.product.id} title={r.product.name} subtitle={`${r.brandName} • ${formatINR(r.product.sellingPrice)}`} actions={<span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">Match {r.score}/100</span>}>
            <div className="space-y-2 text-xs">
              <ul className="space-y-1 text-emerald-700 dark:text-emerald-400">
                {r.reasons.map((x, i) => <li key={i}>• {x}</li>)}
              </ul>
              {r.tradeOffs.length > 0 && (
                <ul className="space-y-1 text-amber-700 dark:text-amber-300">
                  {r.tradeOffs.map((x, i) => <li key={i}>• {x}</li>)}
                </ul>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function InventoryAgeingPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const ageing = useMemo(() => calculateInventoryAgeing({ ...data, branchId }), [data, branchId]);
  const chartData = Object.entries(ageing.summary).map(([band, v]) => ({ band: `${band}d`, count: v.count, value: Math.round(v.value / 100) }));

  return (
    <div className="space-y-4">
      <PageHeader title="Inventory & Ageing Intelligence" subtitle="Age bands calculated from actual device acquisition dates" badge={<IntelligenceBadge />} />
      <Card title="Devices by Ageing Band">
        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
              <XAxis dataKey="band" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" name="Device Count" fill="#0891B2" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <SimpleDataTable
        data={ageing.items}
        exportFilename="leo-inventory-ageing.csv"
        columns={[
          { key: 'ref', label: 'Device Ref', render: (i) => <span className="font-mono text-xs">{i.ref}</span> },
          { key: 'prod', label: 'Product', render: (i) => i.productName },
          { key: 'days', label: 'Age (Days)', align: 'right', sortValue: (i) => i.daysInStock, render: (i) => <span className={i.daysInStock > 90 ? 'font-bold text-rose-600' : ''}>{i.daysInStock}d</span> },
          { key: 'band', label: 'Band', render: (i) => <StatusBadge status={i.daysInStock > 90 ? 'high' : 'open'} /> },
          { key: 'val', label: 'Acq. Value', align: 'right', render: (i) => formatINR(i.value) },
          { key: 'act', label: 'Suggested Action', render: (i) => <span className="text-xs text-muted-foreground">{i.suggestedAction}</span> },
        ]}
      />
    </div>
  );
}

export function ProfitabilityPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const rows = useMemo(() => calculateProductProfitability({ ...data, branchId }), [data, branchId]);
  return (
    <div className="space-y-4">
      <PageHeader title="Product Profitability Analysis" subtitle="High-revenue vs high-margin vs discount-compressed SKUs" badge={<IntelligenceBadge />} />
      <SimpleDataTable
        data={rows.map((r) => ({ ...r, id: r.productId }))}
        exportFilename="leo-profitability.csv"
        columns={[
          { key: 'prod', label: 'Product', render: (r) => <div><div className="font-semibold text-xs">{r.productName}</div><div className="text-[10.5px] text-muted-foreground">{r.brandName} • {r.categoryName}</div></div> },
          { key: 'units', label: 'Units', align: 'right', sortValue: (r) => r.unitsSold, render: (r) => r.unitsSold },
          { key: 'sales', label: 'Net Sales', align: 'right', sortValue: (r) => r.netSales, render: (r) => formatINR(r.netSales) },
          { key: 'disc', label: 'Discounts', align: 'right', render: (r) => formatINR(r.discountImpact) },
          { key: 'gp', label: 'Gross Profit', align: 'right', sortValue: (r) => r.grossProfit, render: (r) => <span className="font-semibold text-emerald-700 dark:text-emerald-400">{formatINR(r.grossProfit)}</span> },
          { key: 'margin', label: 'Margin %', align: 'right', sortValue: (r) => r.marginPercent, render: (r) => `${r.marginPercent}%` },
          { key: 'cls', label: 'Tag', render: (r) => <StatusBadge status={r.classification === 'high_margin' ? 'approved' : r.classification === 'low_margin' ? 'high' : 'open'} /> },
        ]}
      />
    </div>
  );
}

export function AttachmentAnalyticsPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const att = useMemo(() => calculateAccessoryAttachment({ ...data, branchId }), [data, branchId]);
  return (
    <div className="space-y-4">
      <PageHeader title="Accessory Attachment Analysis" subtitle="Co-purchase rates of compatible accessories on device invoices" badge={<IntelligenceBadge />} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KPICard label="Attachment Rate" value={`${att.attachmentRate}%`} subtext={`${att.attachedInvoices} of ${att.eligibleInvoices} device bills`} icon={Sparkles} accent="intelligence" />
        <KPICard label="Avg Accessory Basket" value={formatINR(att.avgAccessoryRevenue)} subtext="Per attached invoice" icon={Sparkles} accent="primary" />
        <KPICard label="Eligible Device Bills" value={att.eligibleInvoices} icon={Sparkles} accent="violet" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Branch Attachment Rate (%)">
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={att.byBranch}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="branchName" />
                <YAxis unit="%" />
                <Tooltip />
                <Bar dataKey="rate" name="Attachment %" fill="#4F46E5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Top Co-Purchased Pairs">
          <ul className="divide-y divide-border text-xs">
            {att.topPairs.map((p) => (
              <li key={p.pair} className="py-2 flex justify-between gap-2">
                <span className="truncate">{p.pair}</span>
                <span className="font-mono font-bold text-primary shrink-0">{p.count}×</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export function SalesAnalyticsPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const data = useIntelligenceData();
  const brandData = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of data.invoices) {
      if (inv.paymentStatus === 'void') continue;
      if (branchId !== 'all' && inv.branchId !== branchId) continue;
      for (const l of inv.lines) map.set(l.brandName, (map.get(l.brandName) || 0) + l.lineTotal);
    }
    return Array.from(map.entries()).map(([name, val]) => ({ name, revenue: Math.round(val / 100) })).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  }, [data.invoices, branchId]);
  return (
    <div className="space-y-4">
      <PageHeader title="Sales Analytics" subtitle="Consolidated brand-wise & revenue breakdown across recorded history" />
      <Card title="Revenue by Brand (₹)">
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={brandData}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
              <Bar dataKey="revenue" name="Revenue" fill="#4F46E5" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
