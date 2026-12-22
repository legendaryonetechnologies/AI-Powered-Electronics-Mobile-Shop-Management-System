import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { addDays } from 'date-fns';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import { Card, Modal, PageHeader, SimpleDataTable, StatusBadge } from '@/components/shared/UIPrimitives';
import { formatDate, formatINR, toPaise, uid } from '@/utils/format';

export function ServiceRequestsPage() {
  const { selectedBranchId } = useAppStore();
  const requests = useLiveQuery(() => db.serviceRequests.orderBy('date').reverse().toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const staff = useLiveQuery(() => db.staff.filter((s) => s.roleId === 'technician').toArray(), []) || [];
  const sMap = new Map(staff.map((s) => [s.id, s.name]));

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ customerId: 'cust-1', brand: 'Samsung', model: 'Demo Smart X5 5G', problem: 'Display crack inspection', techId: 'st-13', est: '2500' });

  const filtered = requests.filter((r) => selectedBranchId === 'all' || r.branchId === selectedBranchId);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === form.customerId);
    await db.serviceRequests.add({
      id: uid(),
      ticketNo: `SRV-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString(),
      estimatedCompletion: addDays(new Date(), 3).toISOString(),
      customerId: form.customerId,
      customerName: cust?.name || 'Walk-in',
      branchId: selectedBranchId === 'all' ? 'br-erode' : selectedBranchId,
      deviceType: 'Smartphone',
      brand: form.brand,
      model: form.model,
      deviceRef: `00999000${Date.now().toString().slice(-7)}`,
      condition: 'Intake visual inspection recorded',
      reportedProblem: form.problem,
      accessoriesReceived: 'Device only',
      isUnderWarranty: false,
      technicianId: form.techId,
      status: 'received',
      partsUsed: [],
      laborCharge: toPaise(450),
      otherCharge: 0,
      discount: 0,
      taxAmount: 0,
      warrantyCoverageAmount: 0,
      totalEstimate: toPaise(Number(form.est) || 450),
      paidAmount: 0,
    });
    toast.success('Service request ticket created.');
    setOpen(false);
  };

  const advanceStatus = async (id: string, cur: string) => {
    const flow = ['received', 'awaiting_diagnosis', 'estimate_prepared', 'in_repair', 'quality_check', 'ready', 'delivered'];
    const idx = flow.indexOf(cur);
    if (idx >= 0 && idx < flow.length - 1) {
      await db.serviceRequests.update(id, { status: flow[idx + 1] as any });
      toast.success(`Ticket moved to ${flow[idx + 1].replace(/_/g, ' ')}.`);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Service Requests & Repairs"
        subtitle="Customer-owned device intake, manual diagnosis, spare parts & quality checklist"
        actions={<button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium"><Plus className="w-3.5 h-3.5" /> New Service Ticket</button>}
      />
      <SimpleDataTable
        data={filtered}
        exportFilename="leo-service-requests.csv"
        columns={[
          { key: 'ticket', label: 'Ticket', render: (r) => <span className="font-mono text-xs font-semibold">{r.ticketNo}</span> },
          { key: 'cust', label: 'Customer', render: (r) => r.customerName },
          { key: 'dev', label: 'Device', render: (r) => `${r.brand} ${r.model}` },
          { key: 'prob', label: 'Issue', render: (r) => <span className="text-xs text-muted-foreground">{r.reportedProblem}</span> },
          { key: 'tech', label: 'Technician', render: (r) => sMap.get(r.technicianId) || '—' },
          { key: 'due', label: 'Est. Completion', render: (r) => formatDate(r.estimatedCompletion) },
          { key: 'est', label: 'Estimate', align: 'right', render: (r) => formatINR(r.totalEstimate) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            key: 'act', label: 'Workflow', align: 'center',
            render: (r) => !['delivered', 'closed', 'cancelled'].includes(r.status) ? (
              <button onClick={() => advanceStatus(r.id, r.status)} className="px-2 py-1 rounded border border-border hover:bg-secondary text-[11px] font-medium">Next →</button>
            ) : <span className="text-[11px] text-muted-foreground">Done</span>,
          },
        ]}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Create Service Request" size="sm">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div><label className="font-medium">Customer</label><select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background">{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="font-medium">Brand</label><input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
            <div><label className="font-medium">Model</label><input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
          </div>
          <div><label className="font-medium">Reported Problem</label><input required value={form.problem} onChange={(e) => setForm({ ...form, problem: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="font-medium">Technician</label><select value={form.techId} onChange={(e) => setForm({ ...form, techId: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background">{staff.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
            <div><label className="font-medium">Initial Estimate (₹)</label><input type="number" value={form.est} onChange={(e) => setForm({ ...form, est: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 rounded-lg border border-border">Cancel</button>
            <button type="submit" className="h-9 px-4 rounded-lg bg-primary text-primary-foreground font-medium">Create Ticket</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function TechniciansPage() {
  const techs = useLiveQuery(() => db.staff.filter((s) => s.roleId === 'technician').toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const bMap = new Map(branches.map((b) => [b.id, b.shortName]));
  return (
    <div className="space-y-4">
      <PageHeader title="Service Technicians" subtitle="Workload, specialisation, completed repairs & rework tracking" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {techs.map((t) => (
          <Card key={t.id} title={t.name} subtitle={t.designation}>
            <div className="space-y-2 text-xs">
              <div className="text-muted-foreground">{t.specialization}</div>
              <div className="text-muted-foreground">Branch: {bMap.get(t.branchId)}</div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
                <div><div className="font-kpi text-base font-bold text-primary">{t.activeAssignments ?? 0}</div><div className="text-[10px] text-muted-foreground">Active</div></div>
                <div><div className="font-kpi text-base font-bold text-emerald-600">{t.completedRepairs ?? 0}</div><div className="text-[10px] text-muted-foreground">Done</div></div>
                <div><div className="font-kpi text-base font-bold text-amber-600">{t.reworkCount ?? 0}</div><div className="text-[10px] text-muted-foreground">Rework</div></div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SparePartsPage() {
  const parts = useLiveQuery(() => db.spareParts.toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Spare Parts Inventory" subtitle="Displays, batteries, connectors & modules allocated to repair jobs" />
      <SimpleDataTable
        data={parts}
        exportFilename="leo-spare-parts.csv"
        columns={[
          { key: 'code', label: 'Part Code', render: (p) => <span className="font-mono text-xs font-semibold">{p.code}</span> },
          { key: 'name', label: 'Part Name', render: (p) => p.name },
          { key: 'cat', label: 'Category', render: (p) => <span className="capitalize text-xs">{p.category.replace(/_/g, ' ')}</span> },
          { key: 'loc', label: 'Bin', render: (p) => <span className="font-mono text-xs">{p.location}</span> },
          { key: 'avail', label: 'Available', align: 'right', render: (p) => <span className={p.availableQty <= p.reorderLevel ? 'text-rose-600 font-bold' : 'font-semibold'}>{p.availableQty}</span> },
          { key: 'cost', label: 'Cost', align: 'right', render: (p) => formatINR(p.acquisitionCost) },
          { key: 'price', label: 'Selling Price', align: 'right', render: (p) => formatINR(p.sellingPrice) },
        ]}
      />
    </div>
  );
}

export function WarrantiesPage() {
  const warranties = useLiveQuery(() => db.warranties.orderBy('startDate').reverse().toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Warranty Registry" subtitle="Automatically generated from finalized sales (demonstration coverage records)" />
      <SimpleDataTable
        data={warranties}
        exportFilename="leo-warranties.csv"
        columns={[
          { key: 'no', label: 'Warranty No', render: (w) => <span className="font-mono text-xs font-semibold">{w.warrantyNo}</span> },
          { key: 'cust', label: 'Customer', render: (w) => cMap.get(w.customerId) || '—' },
          { key: 'prod', label: 'Product', render: (w) => w.productName },
          { key: 'ref', label: 'Device Ref', render: (w) => <span className="font-mono text-xs">{w.deviceRef}</span> },
          { key: 'type', label: 'Provider', render: (w) => <span className="capitalize text-xs">{w.providerType}</span> },
          { key: 'start', label: 'Start', render: (w) => formatDate(w.startDate) },
          { key: 'exp', label: 'Expiry', render: (w) => formatDate(w.expiryDate) },
          { key: 'status', label: 'Status', render: (w) => <StatusBadge status={w.status} /> },
        ]}
      />
    </div>
  );
}

export function WarrantyClaimsPage() {
  const claims = useLiveQuery(() => db.warrantyClaims.toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Warranty Claims" subtitle="Eligibility review, inspection, repair & replacement lifecycle" />
      <SimpleDataTable
        data={claims}
        exportFilename="leo-warranty-claims.csv"
        columns={[
          { key: 'no', label: 'Claim No', render: (c) => <span className="font-mono text-xs font-semibold">{c.claimNo}</span> },
          { key: 'war', label: 'Warranty', render: (c) => <span className="font-mono text-xs">{c.warrantyNo}</span> },
          { key: 'prod', label: 'Product', render: (c) => c.productName },
          { key: 'fault', label: 'Reported Fault', render: (c) => c.reportedFault },
          { key: 'res', label: 'Resolution', render: (c) => <span className="capitalize text-xs">{c.resolution}</span> },
          { key: 'status', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
        ]}
      />
    </div>
  );
}

export function SupplierRMAPage() {
  const rmas = useLiveQuery(() => db.supplierRMAs.toArray(), []) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  const sMap = new Map(suppliers.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Supplier RMA Management" subtitle="Return Merchandise Authorisation workflow (no duplicate stock created)" />
      <SimpleDataTable
        data={rmas}
        exportFilename="leo-supplier-rma.csv"
        columns={[
          { key: 'no', label: 'RMA No', render: (r) => <span className="font-mono text-xs font-semibold">{r.rmaNo}</span> },
          { key: 'sup', label: 'Supplier', render: (r) => sMap.get(r.supplierId) || '—' },
          { key: 'prod', label: 'Product', render: (r) => r.productName },
          { key: 'ref', label: 'Device Ref', render: (r) => <span className="font-mono text-xs">{r.deviceRef}</span> },
          { key: 'defect', label: 'Defect', render: (r) => r.defectDescription },
          { key: 'res', label: 'Resolution', render: (r) => <span className="capitalize text-xs">{r.requestedResolution}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}
