import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { Plus, Banknote, ArrowDownLeft, ArrowUpRight, TrendingUp, Wallet } from 'lucide-react';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import { Card, KPICard, Modal, PageHeader, SimpleDataTable, StatusBadge } from '@/components/shared/UIPrimitives';
import { EXPENSE_CATEGORY_LABELS, PAYMENT_METHOD_LABELS } from '@/config/constants';
import { formatDate, formatINR, toPaise, uid } from '@/utils/format';

export function CashCounterPage() {
  const sessions = useLiveQuery(() => db.cashCounters.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const bMap = new Map(branches.map((b) => [b.id, b.shortName]));

  const closeSession = async (id: string, expected: number) => {
    await db.cashCounters.update(id, { status: 'closed', countedCash: expected, variance: 0 });
    toast.success('Cash counter session closed cleanly.');
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Cash Counter Management" subtitle="Physical drawer reconciliation separated from digital UPI/card collections" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {sessions.map((s) => (
          <Card key={s.id} title={`${bMap.get(s.branchId)} — ${s.counterRef}`} subtitle={`Cashier: ${s.cashierName}`}>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between"><span>Opening Cash</span><span className="tabular-nums">{formatINR(s.openingCash)}</span></div>
              <div className="flex justify-between text-emerald-600"><span>Cash Sales</span><span className="tabular-nums">+{formatINR(s.cashSales)}</span></div>
              <div className="flex justify-between text-emerald-600"><span>Cash Advances</span><span className="tabular-nums">+{formatINR(s.cashAdvances)}</span></div>
              <div className="flex justify-between text-rose-600"><span>Cash Expenses</span><span className="tabular-nums">-{formatINR(s.cashExpenses)}</span></div>
              <div className="flex justify-between font-heading text-base font-bold pt-2 border-t border-border">
                <span>Expected Closing</span>
                <span className="tabular-nums">{formatINR(s.expectedClosing)}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <StatusBadge status={s.status} />
                {s.status === 'open' && (
                  <button onClick={() => closeSession(s.id, s.expectedClosing)} className="px-2.5 py-1 rounded-md bg-primary text-primary-foreground text-[11px] font-medium">
                    Close Counter
                  </button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function DaybookPage() {
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const expenses = useLiveQuery(() => db.expenses.toArray(), []) || [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) || [];

  const entries = useMemo(() => {
    const list = [
      ...invoices.slice(0, 40).map((i) => ({ id: i.id, date: i.date, type: 'Sales Invoice', ref: i.invoiceNo, debit: i.total, credit: 0, note: i.paymentStatus })),
      ...payments.slice(0, 40).map((p) => ({ id: p.id, date: p.date, type: 'Receipt', ref: p.receiptNo, debit: 0, credit: p.amount, note: PAYMENT_METHOD_LABELS[p.method] })),
      ...expenses.map((e) => ({ id: e.id, date: e.date, type: 'Expense', ref: e.expenseNo, debit: e.amount, credit: 0, note: EXPENSE_CATEGORY_LABELS[e.category] })),
    ];
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [invoices, payments, expenses]);

  return (
    <div className="space-y-4">
      <PageHeader title="Daily Daybook" subtitle="Chronological register separating invoices, receipts, and operating expenses" />
      <SimpleDataTable
        data={entries}
        exportFilename="leo-daybook.csv"
        columns={[
          { key: 'date', label: 'Date', render: (e) => formatDate(e.date) },
          { key: 'type', label: 'Type', render: (e) => <span className="font-medium text-xs">{e.type}</span> },
          { key: 'ref', label: 'Ref', render: (e) => <span className="font-mono text-xs">{e.ref}</span> },
          { key: 'debit', label: 'Billed / Outflow', align: 'right', render: (e) => (e.debit ? formatINR(e.debit) : '—') },
          { key: 'credit', label: 'Received', align: 'right', render: (e) => (e.credit ? <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{formatINR(e.credit)}</span> : '—') },
          { key: 'note', label: 'Mode / Note', render: (e) => <span className="text-xs text-muted-foreground capitalize">{e.note}</span> },
        ]}
      />
    </div>
  );
}

export function ExpensesPage() {
  const { selectedBranchId } = useAppStore();
  const expenses = useLiveQuery(() => db.expenses.orderBy('date').reverse().toArray(), []) || [];
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: 'office' as any, description: '', amount: '', payee: '' });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.expenses.add({
      id: uid(),
      expenseNo: `EXP-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString(),
      branchId: selectedBranchId === 'all' ? 'br-erode' : selectedBranchId,
      category: form.category,
      description: form.description,
      amount: toPaise(Number(form.amount) || 0),
      method: 'cash',
      payee: form.payee || 'Demo Vendor',
      status: 'approved',
    });
    toast.success('Expense recorded.');
    setOpen(false);
    setForm({ category: 'office', description: '', amount: '', payee: '' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Expense Management"
        subtitle="Operating expenses tracked separately from device acquisition & refurbishment costs"
        actions={<button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium"><Plus className="w-3.5 h-3.5" /> Record Expense</button>}
      />
      <SimpleDataTable
        data={expenses}
        exportFilename="leo-expenses.csv"
        columns={[
          { key: 'no', label: 'Expense No', render: (e) => <span className="font-mono text-xs font-semibold">{e.expenseNo}</span> },
          { key: 'date', label: 'Date', render: (e) => formatDate(e.date) },
          { key: 'cat', label: 'Category', render: (e) => EXPENSE_CATEGORY_LABELS[e.category] || e.category },
          { key: 'desc', label: 'Description', render: (e) => <span className="text-xs">{e.description}</span> },
          { key: 'method', label: 'Method', render: (e) => PAYMENT_METHOD_LABELS[e.method] || e.method },
          { key: 'amt', label: 'Amount', align: 'right', render: (e) => <span className="font-semibold">{formatINR(e.amount)}</span> },
          { key: 'status', label: 'Status', render: (e) => <StatusBadge status={e.status} /> },
        ]}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Record Operating Expense" size="sm">
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div><label className="font-medium">Category</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background">{Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="font-medium">Description *</label><input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">Amount (₹) *</label><input required type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
          <div><label className="font-medium">Payee</label><input value={form.payee} onChange={(e) => setForm({ ...form, payee: e.target.value })} className="mt-1 w-full h-9 px-2 rounded-lg border border-input bg-background" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 rounded-lg border border-border">Cancel</button>
            <button type="submit" className="h-9 px-4 rounded-lg bg-primary text-primary-foreground font-medium">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ReceivablesPage() {
  const invs = useLiveQuery(() => db.salesInvoices.filter((i) => i.outstandingAmount > 0).toArray(), []) || [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) || [];
  const cMap = new Map(customers.map((c) => [c.id, c.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Customer Receivables" subtitle="Open invoice balances & ageing follow-up" />
      <SimpleDataTable
        data={invs}
        exportFilename="leo-receivables.csv"
        columns={[
          { key: 'no', label: 'Invoice', render: (i) => <span className="font-mono text-xs font-semibold">{i.invoiceNo}</span> },
          { key: 'cust', label: 'Customer', render: (i) => cMap.get(i.customerId) || '—' },
          { key: 'date', label: 'Invoice Date', render: (i) => formatDate(i.date) },
          { key: 'due', label: 'Due Date', render: (i) => formatDate(i.dueDate) },
          { key: 'total', label: 'Invoice Amt', align: 'right', render: (i) => formatINR(i.total) },
          { key: 'paid', label: 'Collected', align: 'right', render: (i) => formatINR(i.paidAmount) },
          { key: 'bal', label: 'Balance Due', align: 'right', render: (i) => <span className="font-bold text-rose-600">{formatINR(i.outstandingAmount)}</span> },
          { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.paymentStatus} /> },
        ]}
      />
    </div>
  );
}

export function PayablesPage() {
  const invs = useLiveQuery(() => db.purchaseInvoices.filter((i) => i.outstandingAmount > 0).toArray(), []) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), []) || [];
  const sMap = new Map(suppliers.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-4">
      <PageHeader title="Supplier Payables" subtitle="Open distributor and wholesaler purchase balances" />
      <SimpleDataTable
        data={invs}
        exportFilename="leo-payables.csv"
        columns={[
          { key: 'no', label: 'Purchase Inv', render: (i) => <span className="font-mono text-xs font-semibold">{i.invNo}</span> },
          { key: 'sup', label: 'Supplier', render: (i) => sMap.get(i.supplierId) || '—' },
          { key: 'date', label: 'Date', render: (i) => formatDate(i.date) },
          { key: 'due', label: 'Due Date', render: (i) => formatDate(i.dueDate) },
          { key: 'total', label: 'Total', align: 'right', render: (i) => formatINR(i.total) },
          { key: 'out', label: 'Outstanding', align: 'right', render: (i) => <span className="font-bold text-rose-600">{formatINR(i.outstandingAmount)}</span> },
          { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.status} /> },
        ]}
      />
    </div>
  );
}

export function FinanceSummaryPage() {
  const branchId = useAppStore((s) => s.selectedBranchId);
  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const expenses = useLiveQuery(() => db.expenses.toArray(), []) || [];
  const pinvs = useLiveQuery(() => db.purchaseInvoices.toArray(), []) || [];
  const matchB = (bid: string) => branchId === 'all' || bid === branchId;

  const validInv = invoices.filter((i) => i.paymentStatus !== 'void' && matchB(i.branchId));
  const netSales = validInv.reduce((s, i) => s + (i.subtotal - i.discountTotal), 0);
  const cogs = validInv.reduce((s, i) => s + i.costOfGoods, 0);
  const grossProfit = netSales - cogs;
  const opEx = expenses.filter((e) => matchB(e.branchId)).reduce((s, e) => s + e.amount, 0);
  const operatingResult = grossProfit - opEx;
  const receivables = validInv.reduce((s, i) => s + i.outstandingAmount, 0);
  const payables = pinvs.filter((p) => matchB(p.branchId)).reduce((s, p) => s + p.outstandingAmount, 0);

  return (
    <div className="space-y-4">
      <PageHeader title="Financial Summary" subtitle="Managerial demonstration P&L summary (ex-tax net sales, COGS, operating result)" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <KPICard label="Net Sales (Ex-Tax)" value={formatINR(netSales, true)} icon={TrendingUp} accent="primary" />
        <KPICard label="Gross Profit Estimate" value={formatINR(grossProfit, true)} subtext={`Margin: ${netSales > 0 ? ((grossProfit / netSales) * 100).toFixed(1) : 0}%`} icon={Banknote} accent="success" />
        <KPICard label="Operating Expenses" value={formatINR(opEx, true)} icon={Wallet} accent="warning" />
        <KPICard label="Demo Operating Result" value={formatINR(operatingResult, true)} subtext="Gross profit minus opex" icon={TrendingUp} accent={operatingResult >= 0 ? 'intelligence' : 'danger'} />
        <KPICard label="Customer Receivables" value={formatINR(receivables, true)} icon={ArrowDownLeft} accent="warning" to="/receivables" />
        <KPICard label="Supplier Payables" value={formatINR(payables, true)} icon={ArrowUpRight} accent="danger" to="/payables" />
      </div>
    </div>
  );
}
