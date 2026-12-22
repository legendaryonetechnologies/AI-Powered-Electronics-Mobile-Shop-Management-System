import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { Download, DatabaseBackup, RotateCcw, CheckCircle2, Trash2, Upload } from 'lucide-react';
import { db } from '@/database/db';
import { exportDatabaseBackup, restoreDatabaseBackup } from '@/database/transactions';
import { resetAndSeedDatabase } from '@/database/seed';
import { ROLES } from '@/config/constants';
import { Card, PageHeader, SimpleDataTable, StatusBadge } from '@/components/shared/UIPrimitives';
import { downloadBlob, exportToCSV, formatDateTime, formatINR } from '@/utils/format';
import { downloadTablePDF } from '@/components/printing/PrintHelpers';

export function ReportsPage() {
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const serviceRequests = useLiveQuery(() => db.serviceRequests.toArray(), []) || [];
  const purchaseOrders = useLiveQuery(() => db.purchaseOrders.toArray(), []) || [];
  const expenses = useLiveQuery(() => db.expenses.toArray(), []) || [];

  const reports = [
    {
      title: 'Sales Register',
      desc: `${invoices.length} invoices with totals, tax & gross profit.`,
      csv: () => exportToCSV(['Invoice', 'Date', 'Total', 'Profit', 'Status'], invoices.map((i) => [i.invoiceNo, i.date.slice(0, 10), i.total / 100, i.grossProfit / 100, i.paymentStatus]), 'sales-register.csv'),
      pdf: () => downloadTablePDF('Sales Register', ['Invoice', 'Date', 'Total', 'Profit', 'Status'], invoices.slice(0, 60).map((i) => [i.invoiceNo, i.date.slice(0, 10), formatINR(i.total), formatINR(i.grossProfit), i.paymentStatus]), 'sales-register.pdf'),
    },
    {
      title: 'IMEI & Serial Device Register',
      desc: `${devices.length} individually tracked physical devices.`,
      csv: () => exportToCSV(['DeviceCode', 'IMEI', 'Serial', 'Status', 'Cost'], devices.map((d) => [d.deviceCode, d.imei1 || '', d.serialNumber || '', d.status, d.acquisitionCost / 100]), 'device-register.csv'),
      pdf: () => downloadTablePDF('IMEI & Serial Register', ['Code', 'Ref', 'Status', 'Cost'], devices.slice(0, 60).map((d) => [d.deviceCode, d.imei1 || d.serialNumber || '', d.status, formatINR(d.acquisitionCost)]), 'device-register.pdf'),
    },
    {
      title: 'Product Master Export',
      desc: `${products.length} electronics products & pricing.`,
      csv: () => exportToCSV(['SKU', 'Name', 'Tracking', 'Cost', 'SellingPrice'], products.map((p) => [p.sku, p.name, p.trackingType, p.purchaseCost / 100, p.sellingPrice / 100]), 'products.csv'),
      pdf: () => downloadTablePDF('Product Catalogue', ['SKU', 'Product', 'Tracking', 'Price'], products.map((p) => [p.sku, p.name, p.trackingType, formatINR(p.sellingPrice)]), 'products.pdf'),
    },
    {
      title: 'Service & Repair Log',
      desc: `${serviceRequests.length} repair tickets & estimates.`,
      csv: () => exportToCSV(['Ticket', 'Customer', 'Device', 'Status', 'Estimate'], serviceRequests.map((s) => [s.ticketNo, s.customerName, s.model, s.status, s.totalEstimate / 100]), 'repairs.csv'),
      pdf: () => downloadTablePDF('Service & Repairs', ['Ticket', 'Customer', 'Device', 'Status', 'Estimate'], serviceRequests.map((s) => [s.ticketNo, s.customerName, s.model, s.status, formatINR(s.totalEstimate)]), 'repairs.pdf'),
    },
    {
      title: 'Purchase Orders Summary',
      desc: `${purchaseOrders.length} supplier POs & statuses.`,
      csv: () => exportToCSV(['PO', 'Date', 'Total', 'Status'], purchaseOrders.map((p) => [p.poNo, p.date.slice(0, 10), p.total / 100, p.status]), 'purchase-orders.csv'),
      pdf: () => downloadTablePDF('Purchase Orders', ['PO', 'Date', 'Total', 'Status'], purchaseOrders.map((p) => [p.poNo, p.date.slice(0, 10), formatINR(p.total), p.status]), 'purchase-orders.pdf'),
    },
    {
      title: 'Operating Expenses Report',
      desc: `${expenses.length} recorded branch expenses.`,
      csv: () => exportToCSV(['ExpenseNo', 'Date', 'Category', 'Amount', 'Payee'], expenses.map((e) => [e.expenseNo, e.date.slice(0, 10), e.category, e.amount / 100, e.payee]), 'expenses.csv'),
      pdf: () => downloadTablePDF('Operating Expenses', ['Ref', 'Date', 'Category', 'Amount'], expenses.map((e) => [e.expenseNo, e.date.slice(0, 10), e.category, formatINR(e.amount)]), 'expenses.pdf'),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Business Reports Centre" subtitle="Export live filtered datasets as CSV (formula-escaped) or printable PDF" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((r) => (
          <Card key={r.title} title={r.title} subtitle={r.desc}>
            <div className="flex gap-2">
              <button onClick={r.csv} className="flex-1 h-9 rounded-lg border border-border hover:bg-secondary text-xs font-medium flex items-center justify-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button onClick={r.pdf} className="flex-1 h-9 rounded-lg bg-primary text-primary-foreground text-xs font-medium flex items-center justify-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const notifications = useLiveQuery(() => db.notifications.filter((n) => !n.isDismissed).toArray(), []) || [];
  const markRead = async (id: string) => {
    await db.notifications.update(id, { isRead: true });
    toast.success('Marked as read.');
  };
  const dismiss = async (id: string) => {
    await db.notifications.update(id, { isDismissed: true });
  };
  const markAllRead = async () => {
    await Promise.all(notifications.map((n) => db.notifications.update(n.id, { isRead: true })));
    toast.success('All notifications marked read.');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications Centre"
        subtitle="Proactive alerts for stock shortages, overdue repairs, approvals & warranties"
        actions={<button onClick={markAllRead} className="h-9 px-3 rounded-lg border border-border bg-card text-xs font-medium hover:bg-secondary">Mark All Read</button>}
      />
      <div className="space-y-2.5">
        {notifications.map((n) => (
          <div key={n.id} className={`bg-card border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${n.isRead ? 'border-border opacity-80' : 'border-cyan-500/40 shadow-sm'}`}>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <StatusBadge status={n.priority} />
                <span className="font-heading font-semibold text-sm">{n.title}</span>
              </div>
              <p className="text-xs text-muted-foreground">{n.message}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!n.isRead && (
                <button onClick={() => markRead(n.id)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-xs hover:bg-secondary">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Read
                </button>
              )}
              <button onClick={() => dismiss(n.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BranchesPage() {
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Branch Management" subtitle="Multi-branch showroom configuration & invoice prefixes" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {branches.map((b) => (
          <Card key={b.id} title={b.shortName} subtitle={`Code: ${b.code} • Prefix: ${b.invoicePrefix}`}>
            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-foreground">{b.name}</div>
              <div className="text-muted-foreground">{b.address}</div>
              <div>Manager: <strong>{b.managerName}</strong></div>
              <div>Hours: {b.businessHours}</div>
              <div>Service Centre: <strong>{b.hasServiceCenter ? 'Available' : 'Sales Only'}</strong></div>
              <div className="pt-2"><StatusBadge status={b.isActive ? 'active' : 'closed'} /></div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function StaffRolesPage() {
  const staff = useLiveQuery(() => db.staff.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const bMap = new Map(branches.map((b) => [b.id, b.shortName]));
  return (
    <div className="space-y-4">
      <PageHeader title="Staff, Roles & Permissions" subtitle="Simulated frontend role controls (demonstration only — not production security)" />
      <SimpleDataTable
        data={staff}
        exportFilename="leo-staff.csv"
        columns={[
          { key: 'id', label: 'Emp ID', render: (s) => <span className="font-mono text-xs">{s.employeeId}</span> },
          { key: 'name', label: 'Name', render: (s) => <span className="font-semibold">{s.name}</span> },
          { key: 'role', label: 'Role', render: (s) => ROLES[s.roleId]?.label || s.roleId },
          { key: 'desig', label: 'Designation', render: (s) => <span className="text-xs text-muted-foreground">{s.designation}</span> },
          { key: 'branch', label: 'Branch', render: (s) => bMap.get(s.branchId) || '—' },
          { key: 'status', label: 'Status', render: (s) => <StatusBadge status={s.isActive ? 'active' : 'closed'} /> },
        ]}
      />
    </div>
  );
}

export function SettingsPage() {
  const settings = useLiveQuery(() => db.settings.get('default'), []);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    await db.settings.update('default', {
      businessName: String(fd.get('businessName') || settings.businessName),
      defaultTaxRate: Number(fd.get('defaultTaxRate')) || 18,
      maxSalesDiscountPercent: Number(fd.get('maxSalesDiscountPercent')) || 5,
      ageingThresholdDays: Number(fd.get('ageingThresholdDays')) || 90,
      forecastHorizonDays: Number(fd.get('forecastHorizonDays')) || 30,
      updatedAt: new Date().toISOString(),
    });
    setSaving(false);
    toast.success('Application settings saved to IndexedDB.');
  };

  if (!settings) return null;

  return (
    <div className="space-y-4">
      <PageHeader title="Application Settings" subtitle="Configure billing, intelligence thresholds, inventory ageing & business profile" />
      <Card>
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div><label className="font-medium">Business Display Name</label><input name="businessName" defaultValue={settings.businessName} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">Default Demonstration Tax (%)</label><input name="defaultTaxRate" type="number" defaultValue={settings.defaultTaxRate} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">Salesperson Max Discount (%)</label><input name="maxSalesDiscountPercent" type="number" defaultValue={settings.maxSalesDiscountPercent} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">Inventory Ageing Alert Threshold (Days)</label><input name="ageingThresholdDays" type="number" defaultValue={settings.ageingThresholdDays} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">Forecast Horizon (Days)</label><input name="forecastHorizonDays" type="number" defaultValue={settings.forecastHorizonDays} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-input bg-background" /></div>
          <div className="flex items-end"><button disabled={saving} type="submit" className="h-9 px-5 rounded-lg bg-primary text-primary-foreground font-semibold">{saving ? 'Saving...' : 'Save Settings'}</button></div>
        </form>
      </Card>
    </div>
  );
}

export function ActivityHistoryPage() {
  const logs = useLiveQuery(() => db.activityLogs.orderBy('timestamp').reverse().toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Activity History" subtitle="Local demonstration audit log (not a tamper-resistant production audit system)" />
      <SimpleDataTable
        data={logs}
        exportFilename="leo-activity-history.csv"
        columns={[
          { key: 'time', label: 'Timestamp', render: (l) => <span className="text-xs">{formatDateTime(l.timestamp)}</span> },
          { key: 'user', label: 'User', render: (l) => <span className="font-semibold text-xs">{l.staffName}</span> },
          { key: 'entity', label: 'Entity', render: (l) => <span className="font-mono text-xs">{l.entityType} ({l.entityRef})</span> },
          { key: 'action', label: 'Action', render: (l) => <StatusBadge status="open" /> },
          { key: 'summary', label: 'Summary', render: (l) => <span className="text-xs text-muted-foreground">{l.summary}</span> },
        ]}
      />
    </div>
  );
}

export function ImportExportPage() {
  return <ReportsPage />;
}

export function BackupRestorePage() {
  const [resetText, setResetText] = useState('');
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    const json = await exportDatabaseBackup();
    downloadBlob(new Blob([json], { type: 'application/json' }), `leo-backup-${new Date().toISOString().slice(0, 10)}.json`);
    toast.success('Versioned JSON backup exported.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const res = await restoreDatabaseBackup(text);
      toast.success(`Restored ${res.recordCount} records across ${res.tableCount} tables.`);
    } catch (err: any) {
      toast.error(err?.message || 'Backup restoration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (resetText !== 'RESET') {
      toast.error('Please type RESET in uppercase to confirm.');
      return;
    }
    setBusy(true);
    try {
      await resetAndSeedDatabase();
      setResetText('');
      toast.success('Demonstration data has been cleanly reset.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Backup, Restore & Data Reset" subtitle="Browser-local IndexedDB persistence — records do not sync across devices" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Export & Restore JSON Backup" subtitle="Includes all master, device, transaction & intelligence tables">
          <div className="space-y-3">
            <button onClick={handleExport} className="w-full h-10 rounded-lg bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-2">
              <DatabaseBackup className="w-4 h-4" /> Download Full JSON Backup
            </button>
            <label className="w-full h-10 rounded-lg border border-dashed border-border hover:border-primary text-xs font-medium flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" /> Restore from JSON Backup File
              <input type="file" accept="application/json" onChange={handleImport} disabled={busy} className="hidden" />
            </label>
          </div>
        </Card>
        <Card title="Reset Demonstration Data" subtitle="Danger zone: removes local changes and restores coherent demo seed">
          <div className="space-y-3 text-xs">
            <p className="text-muted-foreground">Type <strong className="font-mono text-rose-600">RESET</strong> below to restore the original demonstration dataset.</p>
            <input value={resetText} onChange={(e) => setResetText(e.target.value)} placeholder="Type RESET to confirm" className="w-full h-9 px-3 rounded-lg border border-input bg-background font-mono" />
            <button onClick={handleReset} disabled={busy || resetText !== 'RESET'} className="w-full h-9 rounded-lg bg-rose-600 text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40">
              <RotateCcw className="w-3.5 h-3.5" /> Reset Demonstration Data
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
