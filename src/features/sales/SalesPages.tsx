import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import { PageHeader, SimpleDataTable, StatusBadge } from '@/components/shared/UIPrimitives';
import { downloadInvoicePDF } from '@/components/printing/PrintHelpers';
import { PAYMENT_METHOD_LABELS } from '@/config/constants';
import { formatDate, formatINR } from '@/utils/format';

export function SalesInvoicesPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const invoices = useLiveQuery(() => db.salesInvoices.orderBy('date').reverse().toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const cMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const bMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const filtered = invoices.filter((i) => branchId === 'all' || i.branchId === branchId);

  return (
    <div className="space-y-4">
      <PageHeader title="Sales Invoices" subtitle="Complete finalized showroom invoice register with printable demonstration PDF" />
      <SimpleDataTable
        data={filtered}
        exportFilename="leo-sales-invoices.csv"
        searchKeys={(i) => `${i.invoiceNo} ${cMap.get(i.customerId)?.name || ''}`}
        columns={[
          { key: 'no', label: 'Invoice No', render: (i) => <span className="font-mono text-xs font-semibold">{i.invoiceNo}</span> },
          { key: 'date', label: 'Date', sortValue: (i) => i.date, render: (i) => formatDate(i.date) },
          { key: 'cust', label: 'Customer', render: (i) => cMap.get(i.customerId)?.name || '—' },
          { key: 'branch', label: 'Branch', render: (i) => bMap.get(i.branchId)?.shortName || '—' },
          { key: 'items', label: 'Items', align: 'center', render: (i) => i.lines.length },
          { key: 'total', label: 'Total', align: 'right', sortValue: (i) => i.total, render: (i) => <span className="font-semibold">{formatINR(i.total)}</span> },
          { key: 'paid', label: 'Paid', align: 'right', render: (i) => formatINR(i.paidAmount) },
          { key: 'due', label: 'Due', align: 'right', render: (i) => <span className={i.outstandingAmount > 0 ? 'text-rose-600 font-semibold' : ''}>{formatINR(i.outstandingAmount)}</span> },
          { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.paymentStatus} /> },
          {
            key: 'pdf', label: 'PDF', align: 'center',
            render: (i) => (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  downloadInvoicePDF(i, cMap.get(i.customerId), bMap.get(i.branchId));
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border hover:bg-secondary text-[11px]"
              >
                <Download className="w-3 h-3" /> PDF
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}

export function EnquiriesPage() {
  const enquiries = useLiveQuery(() => db.enquiries.toArray(), []) || [];
  const staff = useLiveQuery(() => db.staff.toArray(), []) || [];
  const sMap = new Map(staff.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Customer Enquiries" subtitle="Electronics lead & showroom follow-up CRM" />
      <SimpleDataTable
        data={enquiries}
        exportFilename="leo-enquiries.csv"
        columns={[
          { key: 'ref', label: 'Ref', render: (e) => <span className="font-mono text-xs">{e.ref}</span> },
          { key: 'name', label: 'Customer', render: (e) => <span className="font-semibold">{e.customerName}</span> },
          { key: 'model', label: 'Interested Model', render: (e) => e.preferredModel },
          { key: 'budget', label: 'Budget Range', render: (e) => `${formatINR(e.budgetMin)} – ${formatINR(e.budgetMax)}` },
          { key: 'staff', label: 'Assigned', render: (e) => sMap.get(e.assignedStaffId) || '—' },
          { key: 'followup', label: 'Follow-up', render: (e) => formatDate(e.followUpDate) },
          { key: 'status', label: 'Status', render: (e) => <StatusBadge status={e.status} /> },
        ]}
      />
    </div>
  );
}

export function QuotationsPage() {
  const quotes = useLiveQuery(() => db.quotations.toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Quotations" subtitle="Non-stock-deducting customer price quotes" />
      <SimpleDataTable
        data={quotes}
        exportFilename="leo-quotations.csv"
        columns={[
          { key: 'no', label: 'Quote No', render: (q) => <span className="font-mono text-xs font-semibold">{q.quoteNo}</span> },
          { key: 'date', label: 'Date', render: (q) => formatDate(q.date) },
          { key: 'expiry', label: 'Valid Until', render: (q) => formatDate(q.expiryDate) },
          { key: 'cust', label: 'Customer', render: (q) => cMap.get(q.customerId) || '—' },
          { key: 'total', label: 'Total', align: 'right', render: (q) => <span className="font-semibold">{formatINR(q.total)}</span> },
          { key: 'status', label: 'Status', render: (q) => <StatusBadge status={q.status} /> },
        ]}
      />
    </div>
  );
}

export function SalesOrdersPage() {
  const orders = useLiveQuery(() => db.salesOrders.toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Sales Orders" subtitle="Order lifecycle tracking prior to dispatch & invoicing" />
      <SimpleDataTable
        data={orders}
        exportFilename="leo-sales-orders.csv"
        columns={[
          { key: 'no', label: 'Order No', render: (o) => <span className="font-mono text-xs font-semibold">{o.orderNo}</span> },
          { key: 'date', label: 'Date', render: (o) => formatDate(o.date) },
          { key: 'cust', label: 'Customer', render: (o) => cMap.get(o.customerId) || '—' },
          { key: 'exp', label: 'Expected', render: (o) => formatDate(o.expectedDate) },
          { key: 'total', label: 'Total', align: 'right', render: (o) => <span className="font-semibold">{formatINR(o.total)}</span> },
          { key: 'status', label: 'Status', render: (o) => <StatusBadge status={o.status} /> },
        ]}
      />
    </div>
  );
}

export function SalesReturnsPage() {
  const returns = useLiveQuery(() => db.salesReturns.toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Sales Returns & Replacements" subtitle="Controlled inspection workflow preserving device traceability" />
      <SimpleDataTable
        data={returns}
        exportFilename="leo-sales-returns.csv"
        columns={[
          { key: 'no', label: 'Return No', render: (r) => <span className="font-mono text-xs font-semibold">{r.returnNo}</span> },
          { key: 'inv', label: 'Invoice', render: (r) => <span className="font-mono text-xs">{r.invoiceNo}</span> },
          { key: 'cust', label: 'Customer', render: (r) => cMap.get(r.customerId) || '—' },
          { key: 'reason', label: 'Reason', render: (r) => <span className="capitalize text-xs">{r.reason.replace(/_/g, ' ')}</span> },
          { key: 'val', label: 'Refund Value', align: 'right', render: (r) => formatINR(r.refundAmount) },
          { key: 'disp', label: 'Disposition', render: (r) => <span className="capitalize text-xs">{r.disposition}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}

export function PaymentsPage() {
  const payments = useLiveQuery(() => db.payments.orderBy('date').reverse().toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Payment Receipts" subtitle="Inbound customer collections separated from invoiced revenue" />
      <SimpleDataTable
        data={payments}
        exportFilename="leo-payments.csv"
        columns={[
          { key: 'no', label: 'Receipt', render: (p) => <span className="font-mono text-xs font-semibold">{p.receiptNo}</span> },
          { key: 'date', label: 'Date', render: (p) => formatDate(p.date) },
          { key: 'entity', label: 'Party', render: (p) => p.entityName },
          { key: 'ref', label: 'Reference', render: (p) => <span className="font-mono text-xs">{p.referenceDocNo || '—'}</span> },
          { key: 'method', label: 'Method', render: (p) => PAYMENT_METHOD_LABELS[p.method] || p.method },
          { key: 'amt', label: 'Amount', align: 'right', render: (p) => <span className="font-semibold text-emerald-700 dark:text-emerald-400">{formatINR(p.amount)}</span> },
          { key: 'staff', label: 'Recorded By', render: (p) => p.staffName },
        ]}
      />
    </div>
  );
}

export function DiscountApprovalsPage() {
  const { hasPermission } = useAppStore();
  const canApprove = hasPermission('approve_discount');
  const approvals = useLiveQuery(() => db.discountApprovals.toArray(), []) || [];

  const updateStatus = async (id: string, status: 'approved' | 'rejected') => {
    await db.discountApprovals.update(id, { status });
    toast.success(`Discount request ${status}.`);
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Discount Approvals" subtitle="Configurable threshold approval log for showroom pricing protection" />
      <SimpleDataTable
        data={approvals}
        columns={[
          { key: 'ref', label: 'Ref', render: (a) => <span className="font-mono text-xs font-semibold">{a.ref}</span> },
          { key: 'prod', label: 'Product', render: (a) => a.productName },
          { key: 'price', label: 'Proposed Price', align: 'right', render: (a) => formatINR(a.proposedPrice) },
          { key: 'pct', label: 'Req % / Limit', align: 'center', render: (a) => `${a.requestedDiscountPercent}% / ${a.thresholdPercent}%` },
          { key: 'reason', label: 'Reason', render: (a) => <span className="text-xs text-muted-foreground">{a.reason}</span> },
          { key: 'status', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
          {
            key: 'act', label: 'Action', align: 'center',
            render: (a) =>
              a.status === 'pending' && canApprove ? (
                <div className="flex gap-1.5 justify-center">
                  <button onClick={() => updateStatus(a.id, 'approved')} className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px]">Approve</button>
                  <button onClick={() => updateStatus(a.id, 'rejected')} className="px-2 py-1 rounded bg-rose-600 text-white text-[11px]">Reject</button>
                </div>
              ) : (
                <span className="text-[11px] text-muted-foreground">—</span>
              ),
          },
        ]}
      />
    </div>
  );
}
