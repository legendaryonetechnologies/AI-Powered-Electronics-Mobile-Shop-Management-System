import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { PageHeader, SimpleDataTable, StatusBadge } from '@/components/shared/UIPrimitives';
import { formatDate, formatINR } from '@/utils/format';

export function SuppliersPage() {
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Suppliers" subtitle="Smartphone distributors, electronics wholesalers, accessories & spare parts vendors" />
      <SimpleDataTable
        data={suppliers}
        exportFilename="leo-suppliers.csv"
        columns={[
          { key: 'code', label: 'Code', render: (s) => <span className="font-mono text-xs">{s.code}</span> },
          { key: 'name', label: 'Supplier Name', sortValue: (s) => s.name, render: (s) => <span className="font-semibold">{s.name}</span> },
          { key: 'cat', label: 'Category', render: (s) => <span className="capitalize text-xs">{s.category.replace(/_/g, ' ')}</span> },
          { key: 'contact', label: 'Contact', render: (s) => s.contactPerson },
          { key: 'city', label: 'City', render: (s) => s.city },
          { key: 'lead', label: 'Lead Time', align: 'center', render: (s) => `${s.leadTimeDays}d` },
          { key: 'terms', label: 'Terms', align: 'center', render: (s) => `Net ${s.paymentTermsDays}d` },
          { key: 'limit', label: 'Credit Limit', align: 'right', render: (s) => formatINR(s.creditLimit) },
        ]}
      />
    </div>
  );
}

export function PurchaseRequisitionsPage() {
  const reqs = useLiveQuery(() => db.purchaseRequisitions.toArray(), []) || [];
  const approve = async (id: string) => {
    await db.purchaseRequisitions.update(id, { status: 'approved' });
    toast.success('Requisition approved locally.');
  };
  return (
    <div className="space-y-4">
      <PageHeader title="Purchase Requisitions" subtitle="Manual and AI-generated procurement requests awaiting approval" />
      <SimpleDataTable
        data={reqs}
        exportFilename="leo-requisitions.csv"
        columns={[
          { key: 'no', label: 'Req No', render: (r) => <span className="font-mono text-xs font-semibold">{r.reqNo}</span> },
          { key: 'prod', label: 'Product', render: (r) => r.productName },
          { key: 'avail', label: 'Avail / Inc', align: 'center', render: (r) => `${r.availableStock} / ${r.incomingQty}` },
          { key: 'qty', label: 'Suggested Qty', align: 'right', render: (r) => <span className="font-bold text-primary">{r.suggestedQty}</span> },
          { key: 'source', label: 'Source', render: (r) => <span className="capitalize text-xs">{r.source}</span> },
          { key: 'prio', label: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            key: 'act', label: 'Action', align: 'center',
            render: (r) => r.status === 'pending_approval' || r.status === 'draft' ? (
              <button onClick={() => approve(r.id)} className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px]">Approve</button>
            ) : <span className="text-[11px] text-muted-foreground">—</span>,
          },
        ]}
      />
    </div>
  );
}

export function PurchaseOrdersPage() {
  const pos = useLiveQuery(() => db.purchaseOrders.toArray(), []) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  const sMap = new Map(suppliers.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Purchase Orders" subtitle="Local procurement orders (stock increases only upon Goods Receipt)" />
      <SimpleDataTable
        data={pos}
        exportFilename="leo-purchase-orders.csv"
        columns={[
          { key: 'no', label: 'PO No', render: (p) => <span className="font-mono text-xs font-semibold">{p.poNo}</span> },
          { key: 'date', label: 'Order Date', render: (p) => formatDate(p.date) },
          { key: 'exp', label: 'Expected', render: (p) => formatDate(p.expectedDate) },
          { key: 'sup', label: 'Supplier', render: (p) => sMap.get(p.supplierId) || '—' },
          { key: 'total', label: 'Total', align: 'right', render: (p) => <span className="font-semibold">{formatINR(p.total)}</span> },
          { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
        ]}
      />
    </div>
  );
}

export function GoodsReceiptsPage() {
  const grns = useLiveQuery(() => db.goodsReceipts.toArray(), []) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  const sMap = new Map(suppliers.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Goods Receipt Notes (GRN)" subtitle="Electronics receiving register linked to Purchase Orders" />
      <SimpleDataTable
        data={grns}
        exportFilename="leo-grns.csv"
        columns={[
          { key: 'no', label: 'GRN No', render: (g) => <span className="font-mono text-xs font-semibold">{g.grnNo}</span> },
          { key: 'po', label: 'PO Ref', render: (g) => <span className="font-mono text-xs">{g.poNo}</span> },
          { key: 'date', label: 'Date', render: (g) => formatDate(g.date) },
          { key: 'sup', label: 'Supplier', render: (g) => sMap.get(g.supplierId) || '—' },
          { key: 'dc', label: 'DC Ref', render: (g) => <span className="font-mono text-xs">{g.supplierDeliveryRef}</span> },
          { key: 'items', label: 'Accepted Units', align: 'right', render: (g) => g.items.reduce((s, i) => s + i.acceptedQty, 0) },
          { key: 'status', label: 'Status', render: (g) => <StatusBadge status={g.status} /> },
        ]}
      />
    </div>
  );
}

export function PurchaseInvoicesPage() {
  const invs = useLiveQuery(() => db.purchaseInvoices.toArray(), []) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  const sMap = new Map(suppliers.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Purchase Invoices" subtitle="Supplier financial register (no stock duplication)" />
      <SimpleDataTable
        data={invs}
        exportFilename="leo-purchase-invoices.csv"
        columns={[
          { key: 'no', label: 'Inv No', render: (i) => <span className="font-mono text-xs font-semibold">{i.invNo}</span> },
          { key: 'sup', label: 'Supplier', render: (i) => sMap.get(i.supplierId) || '—' },
          { key: 'date', label: 'Date', render: (i) => formatDate(i.date) },
          { key: 'due', label: 'Due Date', render: (i) => formatDate(i.dueDate) },
          { key: 'total', label: 'Total', align: 'right', render: (i) => formatINR(i.total) },
          { key: 'paid', label: 'Paid', align: 'right', render: (i) => formatINR(i.paidAmount) },
          { key: 'out', label: 'Balance', align: 'right', render: (i) => <span className={i.outstandingAmount > 0 ? 'text-rose-600 font-semibold' : ''}>{formatINR(i.outstandingAmount)}</span> },
          { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.status} /> },
        ]}
      />
    </div>
  );
}

export function PurchaseReturnsPage() {
  const rows = useLiveQuery(() => db.purchaseReturns.toArray(), []) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  const sMap = new Map(suppliers.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Purchase Returns" subtitle="Supplier return adjustments preserving device traceability" />
      <SimpleDataTable
        data={rows}
        exportFilename="leo-purchase-returns.csv"
        columns={[
          { key: 'no', label: 'Return No', render: (r) => <span className="font-mono text-xs font-semibold">{r.returnNo}</span> },
          { key: 'sup', label: 'Supplier', render: (r) => sMap.get(r.supplierId) || '—' },
          { key: 'prod', label: 'Product', render: (r) => r.productName },
          { key: 'reason', label: 'Reason', render: (r) => <span className="text-xs text-muted-foreground">{r.reason}</span> },
          { key: 'val', label: 'Adjustment', align: 'right', render: (r) => formatINR(r.adjustmentValue) },
          { key: 'res', label: 'Resolution', render: (r) => <span className="capitalize text-xs">{r.resolution}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}

export function SupplierPaymentsPage() {
  const invs = useLiveQuery(() => db.purchaseInvoices.filter((i) => i.paidAmount > 0).toArray(), []) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  const sMap = new Map(suppliers.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Supplier Payments" subtitle="Allocated outbound payments against purchase invoices" />
      <SimpleDataTable
        data={invs}
        exportFilename="leo-supplier-payments.csv"
        columns={[
          { key: 'no', label: 'Purchase Inv', render: (i) => <span className="font-mono text-xs font-semibold">{i.invNo}</span> },
          { key: 'sup', label: 'Supplier', render: (i) => sMap.get(i.supplierId) || '—' },
          { key: 'date', label: 'Date', render: (i) => formatDate(i.date) },
          { key: 'paid', label: 'Amount Paid', align: 'right', render: (i) => <span className="font-semibold text-emerald-700 dark:text-emerald-400">{formatINR(i.paidAmount)}</span> },
          { key: 'bal', label: 'Remaining', align: 'right', render: (i) => formatINR(i.outstandingAmount) },
          { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.status} /> },
        ]}
      />
    </div>
  );
}
