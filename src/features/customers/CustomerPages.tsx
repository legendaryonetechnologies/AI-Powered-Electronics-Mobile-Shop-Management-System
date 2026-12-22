import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { Plus, Repeat, CheckCircle2 } from 'lucide-react';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import { calculateExchangeValuation } from '@/domain/pricing';
import { Card, Modal, PageHeader, SimpleDataTable, StatusBadge } from '@/components/shared/UIPrimitives';
import { formatDate, formatINR, toPaise, uid } from '@/utils/format';

export function CustomersPage() {
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', city: 'Erode', type: 'retail' as 'retail' | 'corporate' | 'vip' });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await db.customers.add({
      id: uid(),
      code: `CUST-${Date.now().toString().slice(-4)}`,
      name: form.name.trim(),
      phone: form.phone || '+91 98000 00000',
      email: 'newcustomer@demo.local',
      city: form.city,
      address: `${form.city} (Demo Address)`,
      type: form.type,
      preferredBrands: [],
      preferredCategories: [],
      creditLimit: toPaise(30000),
      loyaltyPoints: 0,
      isActive: true,
      createdAt: new Date().toISOString(),
    });
    toast.success('Customer created.');
    setOpen(false);
    setForm({ name: '', phone: '', city: 'Erode', type: 'retail' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Customers"
        subtitle="Fictional retail, VIP & corporate customer directory"
        actions={<button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium"><Plus className="w-3.5 h-3.5" /> Add Customer</button>}
      />
      <SimpleDataTable
        data={customers}
        exportFilename="leo-customers.csv"
        columns={[
          { key: 'code', label: 'Code', render: (c) => <span className="font-mono text-xs">{c.code}</span> },
          { key: 'name', label: 'Name', sortValue: (c) => c.name, render: (c) => <span className="font-semibold">{c.name}</span> },
          { key: 'phone', label: 'Demo Phone', render: (c) => c.phone },
          { key: 'city', label: 'City', render: (c) => c.city },
          { key: 'type', label: 'Type', render: (c) => <span className="capitalize text-xs px-2 py-0.5 rounded bg-secondary">{c.type}</span> },
          { key: 'orders', label: 'Invoices', align: 'center', render: (c) => invoices.filter((i) => i.customerId === c.id).length },
          { key: 'due', label: 'Outstanding', align: 'right', render: (c) => formatINR(invoices.filter((i) => i.customerId === c.id).reduce((s, i) => s + i.outstandingAmount, 0)) },
          { key: 'pts', label: 'Loyalty Pts', align: 'right', render: (c) => c.loyaltyPoints },
        ]}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Add Customer (Demo)" size="sm">
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div><label className="font-medium">Full Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">Demo Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">City</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 rounded-lg border border-border">Cancel</button>
            <button type="submit" className="h-9 px-4 rounded-lg bg-primary text-primary-foreground font-medium">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function CustomerLedgerPage() {
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const rows = useMemo(
    () =>
      customers.map((c) => {
        const cInvs = invoices.filter((i) => i.customerId === c.id && i.paymentStatus !== 'void');
        return {
          id: c.id,
          name: c.name,
          code: c.code,
          billed: cInvs.reduce((s, i) => s + i.total, 0),
          paid: cInvs.reduce((s, i) => s + i.paidAmount, 0),
          due: cInvs.reduce((s, i) => s + i.outstandingAmount, 0),
          creditLimit: c.creditLimit,
        };
      }),
    [customers, invoices],
  );
  return (
    <div className="space-y-4">
      <PageHeader title="Customer Ledger" subtitle="Billed, collected, and outstanding balance summary per customer" />
      <SimpleDataTable
        data={rows}
        exportFilename="leo-customer-ledger.csv"
        columns={[
          { key: 'code', label: 'Code', render: (r) => <span className="font-mono text-xs">{r.code}</span> },
          { key: 'name', label: 'Customer', sortValue: (r) => r.name, render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'billed', label: 'Total Billed', align: 'right', sortValue: (r) => r.billed, render: (r) => formatINR(r.billed) },
          { key: 'paid', label: 'Paid', align: 'right', render: (r) => formatINR(r.paid) },
          { key: 'due', label: 'Outstanding', align: 'right', sortValue: (r) => r.due, render: (r) => <span className={r.due > 0 ? 'text-rose-600 font-semibold' : ''}>{formatINR(r.due)}</span> },
          { key: 'limit', label: 'Credit Limit', align: 'right', render: (r) => formatINR(r.creditLimit) },
        ]}
      />
    </div>
  );
}

export function ReservationsPage() {
  const res = useLiveQuery(() => db.reservations.toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));
  const pMap = new Map(products.map((p) => [p.id, p.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Product Reservations" subtitle="Temporarily reserved devices/accessories reducing available-to-sell stock" />
      <SimpleDataTable
        data={res}
        exportFilename="leo-reservations.csv"
        columns={[
          { key: 'ref', label: 'Ref', render: (r) => <span className="font-mono text-xs font-semibold">{r.ref}</span> },
          { key: 'cust', label: 'Customer', render: (r) => cMap.get(r.customerId) || '—' },
          { key: 'prod', label: 'Product', render: (r) => pMap.get(r.productId) || '—' },
          { key: 'exp', label: 'Expires', render: (r) => formatDate(r.expiryDate) },
          { key: 'adv', label: 'Advance', align: 'right', render: (r) => formatINR(r.advanceAmount) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}

export function AdvancesPage() {
  const advances = useLiveQuery(() => db.advances.toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Customer Advance Payments" subtitle="Tracked independently from completed sales revenue" />
      <SimpleDataTable
        data={advances}
        exportFilename="leo-advances.csv"
        columns={[
          { key: 'no', label: 'Receipt', render: (a) => <span className="font-mono text-xs font-semibold">{a.receiptNo}</span> },
          { key: 'date', label: 'Date', render: (a) => formatDate(a.date) },
          { key: 'cust', label: 'Customer', render: (a) => cMap.get(a.customerId) || '—' },
          { key: 'orig', label: 'Original', align: 'right', render: (a) => formatINR(a.originalAmount) },
          { key: 'alloc', label: 'Allocated', align: 'right', render: (a) => formatINR(a.allocatedAmount) },
          { key: 'avail', label: 'Available Balance', align: 'right', render: (a) => <span className="font-semibold text-emerald-700 dark:text-emerald-400">{formatINR(a.availableBalance)}</span> },
        ]}
      />
    </div>
  );
}

export function DeviceExchangePage() {
  const { selectedBranchId, activeStaffName } = useAppStore();
  const exchanges = useLiveQuery(() => db.deviceExchanges.orderBy('date').reverse().toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    customerId: 'cust-1',
    brand: 'Samsung',
    model: 'Galaxy S22 (Demo)',
    deviceRef: '',
    baseRupees: '24000',
    ageMonths: '14',
    bodyCondition: 'good' as 'excellent' | 'good' | 'fair' | 'poor',
    displayCondition: 'good' as 'excellent' | 'good' | 'fair' | 'poor',
    cameraOk: true,
    speakerMicOk: true,
    chargingOk: true,
    hasOriginalInvoice: true,
    hasBoxCharger: false,
    backupConfirmed: true,
    accountRemovalConfirmed: true,
    dataWipeConfirmed: true,
  });

  const valuation = calculateExchangeValuation({
    baseValue: toPaise(Number(form.baseRupees) || 0),
    ageMonths: Number(form.ageMonths) || 0,
    bodyCondition: form.bodyCondition,
    displayCondition: form.displayCondition,
    cameraOk: form.cameraOk,
    speakerMicOk: form.speakerMicOk,
    chargingOk: form.chargingOk,
    hasOriginalInvoice: form.hasOriginalInvoice,
    hasBoxCharger: form.hasBoxCharger,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.backupConfirmed || !form.accountRemovalConfirmed) {
      toast.error('Confirm ownership & privacy checklist items before approving exchange credit.');
      return;
    }
    await db.deviceExchanges.add({
      id: uid(),
      exchangeNo: `EXC-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString(),
      customerId: form.customerId,
      branchId: selectedBranchId === 'all' ? 'br-erode' : selectedBranchId,
      category: 'Smartphone',
      brand: form.brand,
      model: form.model,
      ram: '8 GB',
      storage: '128 GB',
      color: 'Assorted',
      deviceRef: form.deviceRef || `00999000${Date.now().toString().slice(-7)}`,
      ageMonths: Number(form.ageMonths) || 0,
      bodyCondition: form.bodyCondition,
      displayCondition: form.displayCondition,
      batteryHealth: 'Observed OK',
      cameraOk: form.cameraOk,
      speakerMicOk: form.speakerMicOk,
      chargingOk: form.chargingOk,
      accessoriesIncluded: form.hasBoxCharger ? 'Box & Charger' : 'Device Only',
      hasOriginalInvoice: form.hasOriginalInvoice,
      ...valuation,
      approvedValue: valuation.estimatedValue,
      evaluatorName: activeStaffName,
      status: 'credit_available',
      creditUsed: false,
      ownershipChecklist: {
        declarationConfirmed: true,
        identifierRecorded: true,
        conditionRecorded: true,
        backupConfirmed: form.backupConfirmed,
        accountRemovalConfirmed: form.accountRemovalConfirmed,
        dataWipeConfirmed: form.dataWipeConfirmed,
        accessRestrictionsNoted: true,
      },
    });
    toast.success(`Exchange credit of ${formatINR(valuation.estimatedValue)} approved! Available in Smart POS.`);
    setOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Device Exchange & Trade-In"
        subtitle="Illustrative valuation calculator with ownership & privacy checklist (never collects passwords/PINs)"
        actions={<button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium"><Repeat className="w-3.5 h-3.5" /> New Exchange Intake</button>}
      />
      <SimpleDataTable
        data={exchanges}
        exportFilename="leo-device-exchanges.csv"
        columns={[
          { key: 'no', label: 'Exchange No', render: (e) => <span className="font-mono text-xs font-semibold">{e.exchangeNo}</span> },
          { key: 'date', label: 'Date', render: (e) => formatDate(e.date) },
          { key: 'cust', label: 'Customer', render: (e) => cMap.get(e.customerId) || '—' },
          { key: 'dev', label: 'Device', render: (e) => `${e.brand} ${e.model}` },
          { key: 'grade', label: 'Grade', align: 'center', render: (e) => <span className="font-bold text-xs px-2 py-0.5 rounded bg-secondary">Grade {e.grade}</span> },
          { key: 'val', label: 'Approved Credit', align: 'right', render: (e) => <span className="font-semibold text-primary">{formatINR(e.approvedValue)}</span> },
          { key: 'used', label: 'Credit Used', align: 'center', render: (e) => (e.creditUsed ? 'Yes' : 'Available') },
          { key: 'status', label: 'Status', render: (e) => <StatusBadge status={e.status} /> },
        ]}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Device Exchange Intake & Valuation" size="lg">
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-3">
            <div><label className="font-medium">Customer</label><select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="font-medium">Brand</label><input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
              <div><label className="font-medium">Model</label><input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="font-medium">Base Demo Resale (₹)</label><input type="number" value={form.baseRupees} onChange={(e) => setForm({ ...form, baseRupees: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
              <div><label className="font-medium">Device Age (Months)</label><input type="number" value={form.ageMonths} onChange={(e) => setForm({ ...form, ageMonths: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="font-medium">Body Condition</label><select value={form.bodyCondition} onChange={(e) => setForm({ ...form, bodyCondition: e.target.value as any })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background"><option value="excellent">Excellent</option><option value="good">Good</option><option value="fair">Fair</option><option value="poor">Poor</option></select></div>
              <div><label className="font-medium">Display Condition</label><select value={form.displayCondition} onChange={(e) => setForm({ ...form, displayCondition: e.target.value as any })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background"><option value="excellent">Excellent</option><option value="good">Good</option><option value="fair">Fair</option><option value="poor">Poor</option></select></div>
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.cameraOk} onChange={(e) => setForm({ ...form, cameraOk: e.target.checked })} /> Camera OK</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.speakerMicOk} onChange={(e) => setForm({ ...form, speakerMicOk: e.target.checked })} /> Speaker/Mic OK</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.chargingOk} onChange={(e) => setForm({ ...form, chargingOk: e.target.checked })} /> Charging OK</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.hasOriginalInvoice} onChange={(e) => setForm({ ...form, hasOriginalInvoice: e.target.checked })} /> Orig. Invoice</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.hasBoxCharger} onChange={(e) => setForm({ ...form, hasBoxCharger: e.target.checked })} /> Box/Charger</label>
            </div>
          </div>

          <div className="space-y-3">
            <Card title="Illustrative Valuation Breakdown">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between"><span>Base Demo Value</span><span>{formatINR(valuation.baseValue)}</span></div>
                <div className="flex justify-between text-rose-600"><span>Age Adjustment</span><span>-{formatINR(valuation.ageDeduction)}</span></div>
                <div className="flex justify-between text-rose-600"><span>Condition Deduction</span><span>-{formatINR(valuation.conditionDeduction)}</span></div>
                <div className="flex justify-between text-rose-600"><span>Repair Deduction</span><span>-{formatINR(valuation.repairDeduction)}</span></div>
                <div className="flex justify-between text-emerald-600"><span>Invoice/Box Bonus</span><span>+{formatINR(valuation.accessoryAdjustment)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Acquisition Margin</span><span>-{formatINR(valuation.marginDeduction)}</span></div>
                <div className="flex justify-between font-heading text-base font-bold pt-2 border-t border-border text-primary">
                  <span>Grade {valuation.grade} Offer</span>
                  <span>{formatINR(valuation.estimatedValue)}</span>
                </div>
              </div>
            </Card>
            <div className="p-3 rounded-lg bg-surface-secondary border border-border space-y-1.5">
              <div className="font-semibold text-[11px] uppercase tracking-wider text-muted-foreground">Ownership &amp; Privacy Checklist (No PINs collected)</div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.backupConfirmed} onChange={(e) => setForm({ ...form, backupConfirmed: e.target.checked })} /> Customer backup responsibility confirmed</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.accountRemovalConfirmed} onChange={(e) => setForm({ ...form, accountRemovalConfirmed: e.target.checked })} /> Account removal status recorded</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.dataWipeConfirmed} onChange={(e) => setForm({ ...form, dataWipeConfirmed: e.target.checked })} /> Personal data wipe noted</label>
            </div>
            <button type="submit" className="w-full h-10 rounded-lg bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Approve Exchange Credit
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function LoyaltyPage() {
  const txns = useLiveQuery(() => db.loyaltyTransactions.orderBy('date').reverse().toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Loyalty Programme" subtitle="Configurable demonstration points earned on eligible retail invoices" />
      <SimpleDataTable
        data={txns}
        exportFilename="leo-loyalty.csv"
        columns={[
          { key: 'date', label: 'Date', render: (t) => formatDate(t.date) },
          { key: 'cust', label: 'Customer', render: (t) => cMap.get(t.customerId) || '—' },
          { key: 'type', label: 'Type', render: (t) => <StatusBadge status={t.type === 'earned' ? 'approved' : 'pending'} /> },
          { key: 'pts', label: 'Points', align: 'right', render: (t) => <span className="font-mono font-bold text-primary">+{t.points}</span> },
          { key: 'ref', label: 'Invoice Ref', render: (t) => <span className="font-mono text-xs">{t.referenceDoc || '—'}</span> },
          { key: 'notes', label: 'Notes', render: (t) => <span className="text-xs text-muted-foreground">{t.notes}</span> },
        ]}
      />
    </div>
  );
}
