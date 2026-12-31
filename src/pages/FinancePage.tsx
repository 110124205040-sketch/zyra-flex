import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, Download, Plus, Search, Trash2, X } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { Expense, ExpenseStatus } from '../types/erp';
import { downloadCSV, formatCurrency, formatDate, todayISO } from '../utils/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  inputClass,
  KpiCard,
  labelClass,
  Modal,
  SegmentedTabs,
  StatusLabel,
} from '../components/ui/Primitives';

export function FinancePage() {
  const {
    state,
    addExpense,
    updateExpenseStatus,
    deleteExpense,
    quickCreateTarget,
    setQuickCreateTarget,
    pushToast,
  } = useErp();

  const [statusFilter, setStatusFilter] = useState<'All' | ExpenseStatus>('All');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [vendor, setVendor] = useState('');
  const [category, setCategory] = useState<Expense['category']>('Cloud & Software');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(1250);
  const [paymentMethod, setPaymentMethod] = useState<Expense['paymentMethod']>('Corporate Card');
  const [reference, setReference] = useState('');

  useEffect(() => {
    if (quickCreateTarget === 'expense') {
      setCreateOpen(true);
      setQuickCreateTarget(null);
    }
  }, [quickCreateTarget, setQuickCreateTarget]);

  const currency = state.settings.currency;
  const isDark = state.settings.theme === 'dark';

  const summary = useMemo(() => {
    const approved = state.expenses.filter((e) => e.status === 'Approved').reduce((s, e) => s + e.amount, 0);
    const pending = state.expenses.filter((e) => e.status === 'Pending').reduce((s, e) => s + e.amount, 0);
    const totalRev = state.invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.total, 0);
    const pendingCount = state.expenses.filter((e) => e.status === 'Pending').length;
    return { approved, pending, totalRev, pendingCount };
  }, [state.expenses, state.invoices]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    state.expenses
      .filter((e) => e.status !== 'Rejected')
      .forEach((e) => map.set(e.category, (map.get(e.category) || 0) + e.amount));
    return Array.from(map.entries())
      .map(([cat, total]) => ({ category: cat, total }))
      .sort((a, b) => b.total - a.total);
  }, [state.expenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.expenses.filter((e) => {
      if (statusFilter !== 'All' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.vendor.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q)
      );
    });
  }, [state.expenses, statusFilter, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    addExpense({
      date: todayISO(),
      category,
      vendor: vendor.trim(),
      description: description.trim() || `${category} operating expense`,
      amount: Number(amount),
      paymentMethod,
      reference: reference.trim() || `REF-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'Pending',
      submittedBy: state.employees[0]?.name || 'Elena Rostova',
    });
    setCreateOpen(false);
    setVendor('');
    setDescription('');
    setReference('');
  };

  const handleExport = () => {
    downloadCSV(
      'zyra-expenses.csv',
      ['ID', 'Date', 'Category', 'Vendor', 'Description', 'Payment Method', 'Reference', 'Status', 'Amount'],
      filtered.map((e) => [e.id, e.date, e.category, e.vendor, e.description, e.paymentMethod, e.reference, e.status, e.amount.toFixed(2)]),
    );
    pushToast({ type: 'success', title: 'Exported expense ledger CSV' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Finance & Expenses
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review operating expenditure, approve pending reimbursements, and inspect spend categories.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={handleExport} className={btnSecondaryClass}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryClass}>
            <Plus className="h-3.5 w-3.5" />
            Log Expense
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Approved Expenses" value={formatCurrency(summary.approved, currency)} meta="Current ledger period" />
        <KpiCard
          label="Pending Approvals"
          value={formatCurrency(summary.pending, currency)}
          meta={`${summary.pendingCount} item(s) awaiting review`}
          positive={summary.pendingCount === 0}
        />
        <KpiCard label="Collected Invoice Cash" value={formatCurrency(summary.totalRev, currency)} meta="Settled AR inflows" />
        <KpiCard label="Top Spend Category" value={byCategory[0]?.category || '—'} meta={byCategory[0] ? formatCurrency(byCategory[0].total, currency) : 'No expenses'} />
      </div>

      {/* Category Distribution Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Operating Spend by Category
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Excludes rejected entries
          </p>
        </div>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byCategory} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#1E293B' : '#E2E8F0'} />
              <XAxis
                type="number"
                tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }}
                tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="category"
                width={120}
                tick={{ fill: isDark ? '#CBD5E1' : '#334155', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(val: unknown) => [formatCurrency(Number(val), currency), 'Spend']}
              />
              <Bar dataKey="total" fill="#1D4ED8" radius={[0, 6, 6, 0]} maxBarSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'All', label: 'All Entries', count: state.expenses.length },
            { value: 'Approved', label: 'Approved', count: state.expenses.filter((e) => e.status === 'Approved').length },
            { value: 'Pending', label: 'Pending', count: state.expenses.filter((e) => e.status === 'Pending').length },
            { value: 'Rejected', label: 'Rejected', count: state.expenses.filter((e) => e.status === 'Rejected').length },
          ]}
        />
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor, category, ref..."
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No expenses found"
          description="Log a new operating expense or adjust filters."
          actionLabel="Log Expense"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <th className="px-5 py-3">Entry</th>
                  <th className="px-4 py-3">Vendor & Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{exp.id}</div>
                      <div className="text-[11px]">{exp.reference}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{exp.vendor}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{exp.description}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">{exp.category}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {formatDate(exp.date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusLabel status={exp.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(exp.amount, currency)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        {exp.status === 'Pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => updateExpenseStatus(exp.id, 'Approved')}
                              title="Approve"
                              className="rounded-md p-1.5 text-emerald-700 hover:bg-emerald-50 cursor-pointer dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateExpenseStatus(exp.id, 'Rejected')}
                              title="Reject"
                              className="rounded-md p-1.5 text-red-600 hover:bg-red-50 cursor-pointer dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => deleteExpense(exp.id)}
                          title="Delete"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Log Expense Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Operating Expense"
        subtitle="Record a vendor bill, reimbursement, or corporate card charge."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Vendor / Payee</label>
              <input type="text" value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Cloudflare Inc." className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as Expense['category'])} className={inputClass}>
                <option value="Cloud & Software">Cloud & Software</option>
                <option value="Payroll">Payroll</option>
                <option value="Logistics">Logistics</option>
                <option value="Facilities">Facilities</option>
                <option value="Marketing">Marketing</option>
                <option value="Equipment">Equipment</option>
                <option value="Travel">Travel</option>
                <option value="Legal & Tax">Legal & Tax</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Amount</label>
              <input type="number" min={1} step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
            <div>
              <label className={labelClass}>Payment Method</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as Expense['paymentMethod'])} className={inputClass}>
                <option value="Corporate Card">Corporate Card</option>
                <option value="ACH">ACH</option>
                <option value="Wire Transfer">Wire Transfer</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Reference #</label>
              <input type="text" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="INV-8821" className={`${inputClass} font-mono`} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief memo for accounting..." className={inputClass} required />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass}>
              Submit Expense
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
