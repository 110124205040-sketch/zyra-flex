import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Bot, Loader2, RotateCcw, Send, Trash2, X } from 'lucide-react';
import { useErp, type AssistantMessageItem } from '../../store/ErpContext';
import type { ErpState, PageId } from '../../types/erp';

export type { AssistantMessageItem };

const SUGGESTED_QUESTIONS = [
  'What are our total sales this month?',
  'Which products have low stock?',
  'How many employees are present today?',
  'What payments are pending?',
  'Summarize our Q4 profit and margin',
  'Suggest actions to improve cash flow',
];

function buildErpSnapshot(state: ErpState) {
  const latestMonth = state.monthlyHistory[state.monthlyHistory.length - 1];
  const prevMonth = state.monthlyHistory[state.monthlyHistory.length - 2];

  const orderTotalsByStatus = state.orders.reduce<Record<string, { count: number; total: number }>>(
    (acc, o) => {
      acc[o.status] = acc[o.status] || { count: 0, total: 0 };
      acc[o.status].count += 1;
      acc[o.status].total += o.total;
      return acc;
    },
    {},
  );

  const invoiceTotalsByStatus = state.invoices.reduce<Record<string, { count: number; total: number; balance: number }>>(
    (acc, inv) => {
      acc[inv.status] = acc[inv.status] || { count: 0, total: 0, balance: 0 };
      acc[inv.status].count += 1;
      acc[inv.status].total += inv.total;
      acc[inv.status].balance += Math.max(0, inv.total - inv.amountPaid);
      return acc;
    },
    {},
  );

  const expenseTotalsByStatus = state.expenses.reduce<Record<string, { count: number; total: number }>>(
    (acc, e) => {
      acc[e.status] = acc[e.status] || { count: 0, total: 0 };
      acc[e.status].count += 1;
      acc[e.status].total += e.amount;
      return acc;
    },
    {},
  );

  const employeeStatusCounts = state.employees.reduce<Record<string, number>>((acc, emp) => {
    acc[emp.status] = (acc[emp.status] || 0) + 1;
    return acc;
  }, {});

  return {
    company: state.settings.companyName,
    currency: state.settings.currency,
    taxRatePercent: state.settings.defaultTaxRate,
    referenceDate: '2026-12-30',
    monthlyHistory: state.monthlyHistory,
    latestMonthSummary: latestMonth,
    previousMonthSummary: prevMonth,
    salesOrders: {
      totalCount: state.orders.length,
      byStatus: orderTotalsByStatus,
      recentOrders: state.orders.slice(0, 12).map((o) => ({
        id: o.id,
        customer: o.customerName,
        date: o.date,
        status: o.status,
        total: Number(o.total.toFixed(2)),
      })),
    },
    invoices: {
      totalCount: state.invoices.length,
      byStatus: invoiceTotalsByStatus,
      items: state.invoices.map((i) => ({
        id: i.id,
        customer: i.customerName,
        dueDate: i.dueDate,
        status: i.status,
        total: Number(i.total.toFixed(2)),
        balanceDue: Number(Math.max(0, i.total - i.amountPaid).toFixed(2)),
      })),
    },
    inventory: {
      totalSkus: state.products.length,
      totalUnits: state.products.reduce((s, p) => s + p.stock, 0),
      totalCostValue: Number(state.products.reduce((s, p) => s + p.stock * p.costPrice, 0).toFixed(2)),
      products: state.products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        stock: p.stock,
        reorderLevel: p.reorderLevel,
        status: p.status,
        supplier: p.supplierName,
        warehouse: p.warehouse,
      })),
    },
    approvals: {
      pendingCount: state.approvals.filter((a) => a.status === 'Pending').length,
      pending: state.approvals
        .filter((a) => a.status === 'Pending')
        .map((a) => ({ id: a.id, type: a.type, title: a.title, requester: a.requester, amount: a.amount })),
    },
    finance: {
      expensesByStatus: expenseTotalsByStatus,
      pendingExpenses: state.expenses
        .filter((e) => e.status === 'Pending')
        .map((e) => ({ id: e.id, vendor: e.vendor, category: e.category, amount: e.amount })),
    },
    hr: {
      totalEmployees: state.employees.length,
      byStatus: employeeStatusCounts,
      presentTodayCount: (employeeStatusCounts.Active || 0) + (employeeStatusCounts.Remote || 0),
      annualBasePayroll: state.employees.reduce((s, e) => s + e.salary, 0),
      employees: state.employees.map((e) => ({
        name: e.name,
        role: e.role,
        department: e.department,
        status: e.status,
      })),
    },
  };
}

function formatTime(): string {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date());
}

export function AiAssistantBody({
  onNavigate,
  compact = false,
}: {
  onNavigate?: (page: PageId) => void;
  compact?: boolean;
}) {
  const { state, setActivePage, assistantMessages, setAssistantMessages } = useErp();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : { configured: false }))
      .then((data: { configured?: boolean }) => {
        if (active) setServerConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setServerConfigured(false);
      });
    window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [assistantMessages, loading]);

  const askAssistant = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    const userMsg: AssistantMessageItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: question,
      timestamp: formatTime(),
    };

    const historyForRequest = assistantMessages
      .filter((m) => !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setAssistantMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: historyForRequest,
          snapshot: buildErpSnapshot(state),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        answer?: string;
        highlights?: { label: string; value: string }[];
        actions?: { label: string; description: string; page: PageId }[];
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        if (payload.code === 'KEY_NOT_CONFIGURED') setServerConfigured(false);
        throw new Error(payload.error || `Request failed with status ${response.status}.`);
      }

      setServerConfigured(true);
      setAssistantMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: payload.answer || 'No response text was returned.',
          timestamp: formatTime(),
          highlights: payload.highlights || [],
          actions: payload.actions || [],
        },
      ]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach the Zyra AI Assistant. Please try again.';
      setAssistantMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: message,
          timestamp: formatTime(),
          error: true,
          retryQuestion: question,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askAssistant(input);
  };

  const handleAction = (page: PageId) => {
    if (onNavigate) {
      onNavigate(page);
    } else {
      setActivePage(page);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {serverConfigured === false ? (
        <div className="flex items-start gap-2.5 border-b border-amber-200 bg-amber-50/80 px-5 py-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            Live AI analysis requires a server-side <span className="font-mono">GEMINI_API_KEY</span> configured in{' '}
            <strong>Settings &gt; Secrets</strong>. This workspace uses sample browser data and does not fabricate AI
            replies when disconnected.
          </div>
        </div>
      ) : null}

      <div className={`flex-1 overflow-y-auto px-5 py-5 space-y-5 ${compact ? '' : 'max-w-4xl mx-auto w-full'}`}>
        {assistantMessages.length === 0 ? (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ask about your business operations
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Connected to server-side Gemini when configured. Answers analyze your current browser workspace
                snapshot across sales, employees, inventory, pending approvals, and finance.
              </p>
            </div>
            <div className="space-y-2">
              <div className="text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
                Suggested questions
              </div>
              <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => void askAssistant(q)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-[var(--zyra-accent)] hover:text-accent cursor-pointer disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
                  >
                    <span>{q}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          assistantMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                <span>{msg.role === 'user' ? 'You' : 'Zyra AI'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{msg.timestamp}</span>
              </div>

              {msg.role === 'user' ? (
                <div className="max-w-[85%] rounded-xl rounded-tr-sm bg-accent px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
                  {msg.text}
                </div>
              ) : msg.error ? (
                <div className="w-full rounded-xl border border-red-200 bg-red-50/80 p-3.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="flex-1 leading-relaxed">{msg.text}</div>
                  </div>
                  {msg.retryQuestion ? (
                    <button
                      type="button"
                      onClick={() => void askAssistant(msg.retryQuestion!)}
                      className="mt-2.5 inline-flex items-center gap-1.5 font-medium text-red-700 hover:underline cursor-pointer dark:text-red-300"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Retry question
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="w-full space-y-3 rounded-xl rounded-tl-sm border border-slate-200 bg-slate-50/60 p-4 text-[13px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200">
                  <div className="whitespace-pre-line">{msg.text}</div>

                  {msg.highlights && msg.highlights.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2.5 border-t border-slate-200/80 pt-3 sm:grid-cols-4 dark:border-slate-800">
                      {msg.highlights.map((item, idx) => (
                        <div key={idx} className="min-w-0">
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{item.label}</div>
                          <div className="truncate font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {item.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {msg.actions && msg.actions.length > 0 ? (
                    <div className="space-y-1.5 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Recommended actions
                      </div>
                      <div className={compact ? 'space-y-1.5' : 'grid gap-2 sm:grid-cols-3'}>
                        {msg.actions.map((action, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleAction(action.page)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition-colors hover:border-[var(--zyra-accent)] cursor-pointer dark:border-slate-700 dark:bg-[#111827]"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium text-accent">{action.label}</div>
                              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {action.description}
                              </div>
                            </div>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ))
        )}

        {loading ? (
          <div className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
            <span>Analyzing workspace records...</span>
          </div>
        ) : null}

        <div ref={bottomRef} />
      </div>

      {assistantMessages.length > 0 && !loading ? (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-5 py-2 dark:border-slate-800/80">
          {SUGGESTED_QUESTIONS.slice(0, 4).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void askAssistant(q)}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 transition-colors hover:border-[var(--zyra-accent)] hover:text-accent cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {q}
            </button>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]"
      >
        <div className={`flex items-end gap-2 ${compact ? '' : 'max-w-4xl mx-auto'}`}>
          <textarea
            ref={inputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void askAssistant(input);
              }
            }}
            disabled={loading}
            maxLength={1000}
            placeholder="Ask about sales, low stock, attendance, pending invoices..."
            className="flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[var(--zyra-accent)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--zyra-accent)]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AiAssistantPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { assistantMessages, setAssistantMessages, setActivePage } = useErp();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Zyra AI Business Assistant"
        className="flex h-full w-full max-w-[460px] flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111827]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Bot className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-[15px] font-semibold text-slate-900 truncate dark:text-slate-100">
                Zyra AI Assistant
              </h2>
              <p className="text-[11.5px] text-slate-500 truncate dark:text-slate-400">
                Workspace snapshot · Powered by Gemini
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {assistantMessages.length > 0 ? (
              <button
                type="button"
                onClick={() => setAssistantMessages([])}
                title="Clear conversation"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Assistant"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <AiAssistantBody
          compact
          onNavigate={(page) => {
            setActivePage(page);
            onClose();
          }}
        />
      </section>
    </div>
  );
}
