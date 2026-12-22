import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bot, Send, Sparkles, X, ArrowRight } from 'lucide-react';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/appStore';
import { runLocalAssistantQuery } from '@/domain/intelligence';
import { BRANDING } from '@/config/constants';
import type { AssistantMessage } from '@/types';
import { uid } from '@/utils/format';

const QUICK_PROMPTS = [
  "What are today's sales?",
  "Show this month's revenue",
  'Which products are low in stock?',
  'Which mobile brand has the highest sales?',
  'Which devices have been in stock for over 90 days?',
  'Show pending repair jobs',
  'Which repairs are overdue?',
  'What is the outstanding customer balance?',
  'Which branch has the highest revenue?',
];

export function AssistantDrawer() {
  const open = useAppStore((s) => s.assistantOpen);
  const setOpen = useAppStore((s) => s.setAssistantOpen);
  const branchId = useAppStore((s) => s.selectedBranchId);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      timestamp: new Date().toISOString(),
      role: 'assistant',
      content: `Hello! I am the **LEO Local Business Assistant**. I run deterministic queries directly against your browser's IndexedDB records (no external AI API). Ask me about sales, stock, repairs, warranties, or balances.`,
      followUps: QUICK_PROMPTS.slice(0, 4),
    },
  ]);

  const invoices = useLiveQuery(() => db.salesInvoices.toArray(), []) || [];
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const brands = useLiveQuery(() => db.brands.toArray(), []) || [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) || [];
  const devices = useLiveQuery(() => db.devices.toArray(), []) || [];
  const lots = useLiveQuery(() => db.inventoryLots.toArray(), []) || [];
  const purchaseOrders = useLiveQuery(() => db.purchaseOrders.toArray(), []) || [];
  const purchaseInvoices = useLiveQuery(() => db.purchaseInvoices.toArray(), []) || [];
  const serviceRequests = useLiveQuery(() => db.serviceRequests.toArray(), []) || [];
  const warrantyClaims = useLiveQuery(() => db.warrantyClaims.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const staff = useLiveQuery(() => db.staff.toArray(), []) || [];

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const userMsg: AssistantMessage = { id: uid(), timestamp: new Date().toISOString(), role: 'user', content: clean };
    const reply = runLocalAssistantQuery(clean, {
      invoices,
      products,
      brands,
      categories,
      devices,
      lots,
      purchaseOrders,
      purchaseInvoices,
      serviceRequests,
      warrantyClaims,
      branches,
      staff,
      branchId,
    });
    setMessages((prev) => [...prev, userMsg, reply]);
    setInput('');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-card border-l border-border shadow-2xl flex flex-col animate-fade-in">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between intelligence-panel">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="font-heading font-semibold text-sm text-foreground">AI Business Assistant</div>
            <div className="text-[10.5px] text-cyan-700 dark:text-cyan-300 font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> {BRANDING.intelligenceLabel}
            </div>
          </div>
        </div>
        <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => (
          <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div
              className={
                m.role === 'user'
                  ? 'max-w-[85%] rounded-xl rounded-br-sm bg-primary text-primary-foreground px-3.5 py-2.5 text-sm'
                  : 'max-w-[95%] rounded-xl rounded-bl-sm bg-surface-secondary border border-border px-3.5 py-2.5 text-sm text-foreground space-y-2'
              }
            >
              <div className="whitespace-pre-line leading-relaxed text-[13px]">
                {m.content.replace(/\*\*(.*?)\*\*/g, '$1')}
              </div>
              {m.periodLabel && <div className="text-[10.5px] text-muted-foreground">{m.periodLabel}</div>}
              {m.dataRows && m.columns && m.dataRows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-border bg-card">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="bg-surface-secondary">
                        {m.columns.map((c) => (
                          <th key={c} className="px-2 py-1 text-left font-semibold text-muted-foreground">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {m.dataRows.map((row, ri) => (
                        <tr key={ri}>
                          {m.columns!.map((c) => (
                            <td key={c} className="px-2 py-1 whitespace-nowrap">{String(row[c] ?? '')}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {m.reportLink && (
                <Link
                  to={m.reportLink}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  {m.reportLabel || 'View Report'} <ArrowRight className="w-3 h-3" />
                </Link>
              )}
              {m.followUps && m.followUps.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.followUps.map((f) => (
                    <button
                      key={f}
                      onClick={() => send(f)}
                      className="text-[11px] px-2 py-1 rounded-full bg-card border border-border hover:border-primary/50 text-foreground transition-colors"
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="p-3 border-t border-border flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about sales, stock, repairs..."
          className="flex-1 h-9 px-3 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          className="h-9 px-3 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover flex items-center justify-center"
          aria-label="Send query"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
