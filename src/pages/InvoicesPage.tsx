import { useEffect, useMemo, useState } from 'react';
import { Check, Download, Eye, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { Invoice, InvoiceStatus, LineItem } from '../types/erp';
import { addDaysISO, downloadCSV, formatCurrency, formatDate, todayISO } from '../utils/format';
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

export function InvoicesPage() {
  const {
    state,
    addInvoice,
    updateInvoiceStatus,
    deleteInvoice,
    quickCreateTarget,
    setQuickCreateTarget,
    pushToast,
  } = useErp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | InvoiceStatus>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);

  const [customerId, setCustomerId] = useState(state.customers[0]?.id || '');
  const [dueDate, setDueDate] = useState(addDaysISO(30));
  const [initialStatus, setInitialStatus] = useState<InvoiceStatus>('Sent');
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<{ productId: string; quantity: number }[]>([
    { productId: state.products[0]?.id || '', quantity: 2 },
  ]);

  useEffect(() => {
    if (quickCreateTarget === 'invoice') {
      setCreateOpen(true);
      setQuickCreateTarget(null);
    }
  }, [quickCreateTarget, setQuickCreateTarget]);

  const currency = state.settings.currency;

  const summary = useMemo(() => {
    const paid = state.invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.total, 0);
    const outstanding = state.invoices
      .filter((i) => i.status === 'Sent' || i.status === 'Overdue')
      .reduce((s, i) => s + (i.total - i.amountPaid), 0);
    const overdue = state.invoices.filter((i) => i.status === 'Overdue').reduce((s, i) => s + i.total, 0);
    const drafts = state.invoices.filter((i) => i.status === 'Draft').length;
    return { paid, outstanding, overdue, drafts };
  }, [state.invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.invoices.filter((inv) => {
      if (statusFilter !== 'All' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return inv.id.toLowerCase().includes(q) || inv.customerName.toLowerCase().includes(q) || inv.customerEmail.toLowerCase().includes(q);
    });
  }, [state.invoices, search, statusFilter]);

  const draftTotals = useMemo(() => {
    const subtotal = draftItems.reduce((sum, item) => {
      const prod = state.products.find((p) => p.id === item.productId);
      return sum + (prod ? prod.unitPrice * item.quantity : 0);
    }, 0);
    const tax = subtotal * (state.settings.defaultTaxRate / 100);
    return { subtotal, tax, total: subtotal + tax };
  }, [draftItems, state.products, state.settings.defaultTaxRate]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const customer = state.customers.find((c) => c.id === customerId);
    if (!customer) return;

    const items: LineItem[] = draftItems
      .map((item, idx) => {
        const prod = state.products.find((p) => p.id === item.productId);
        if (!prod || item.quantity <= 0) return null;
        return {
          id: `ILI-${Date.now()}-${idx}`,
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          quantity: item.quantity,
          unitPrice: prod.unitPrice,
        };
      })
      .filter((x): x is LineItem => x !== null);

    if (items.length === 0) return;

    addInvoice({
      customerId: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      issueDate: todayISO(),
      dueDate,
      status: initialStatus,
      items,
      subtotal: draftTotals.subtotal,
      taxRate: state.settings.defaultTaxRate,
      tax: draftTotals.tax,
      total: draftTotals.total,
      amountPaid: initialStatus === 'Paid' ? draftTotals.total : 0,
      notes: notes.trim() || undefined,
    });
    setCreateOpen(false);
    setNotes('');
  };

  const handleExport = () => {
    downloadCSV(
      'zyra-invoices.csv',
      ['Invoice ID', 'Customer', 'Email', 'Issue Date', 'Due Date', 'Status', 'Subtotal', 'Tax', 'Total', 'Paid'],
      filtered.map((i) => [
        i.id,
        i.customerName,
        i.customerEmail,
        i.issueDate,
        i.dueDate,
        i.status,
        i.subtotal.toFixed(2),
        i.tax.toFixed(2),
        i.total.toFixed(2),
        i.amountPaid.toFixed(2),
      ]),
    );
    pushToast({ type: 'success', title: 'Exported invoices CSV' });
  };

  const livePreview = previewInvoice ? state.invoices.find((i) => i.id === previewInvoice.id) || null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Invoices & Billing
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Issue invoices, reconcile collections, and print formal billing statements.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={handleExport} className={btnSecondaryClass}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryClass}>
            <Plus className="h-3.5 w-3.5" />
            New Invoice
          </button>
        </div>
      </div>

      {/* AR Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Collected Revenue"
          value={formatCurrency(summary.paid, currency)}
          meta="Settled invoices in ledger"
        />
        <KpiCard
          label="Open Receivables"
          value={formatCurrency(summary.outstanding, currency)}
          meta="Sent and overdue balances"
        />
        <KpiCard
          label="Overdue Amount"
          value={formatCurrency(summary.overdue, currency)}
          meta="Past net payment due date"
          positive={summary.overdue === 0}
        />
        <KpiCard
          label="Drafts Pending Issue"
          value={String(summary.drafts)}
          meta="Awaiting finance approval"
        />
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'All', label: 'All', count: state.invoices.length },
            { value: 'Paid', label: 'Paid', count: state.invoices.filter((i) => i.status === 'Paid').length },
            { value: 'Sent', label: 'Sent', count: state.invoices.filter((i) => i.status === 'Sent').length },
            { value: 'Overdue', label: 'Overdue', count: state.invoices.filter((i) => i.status === 'Overdue').length },
            { value: 'Draft', label: 'Draft', count: state.invoices.filter((i) => i.status === 'Draft').length },
          ]}
        />
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice # or customer..."
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No invoices found"
          description="Adjust your filters or issue a new invoice."
          actionLabel="New Invoice"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <th className="px-5 py-3">Invoice</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                      {inv.id}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{inv.customerName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{inv.customerEmail}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {formatDate(inv.issueDate)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusLabel status={inv.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(inv.total, currency)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {inv.status !== 'Paid' ? (
                          <button
                            type="button"
                            onClick={() => updateInvoiceStatus(inv.id, 'Paid')}
                            title="Mark as Paid"
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer dark:text-emerald-400 dark:hover:bg-emerald-950/50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span className="hidden xl:inline">Mark Paid</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(inv)}
                          title="Preview & Print"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteInvoice(inv.id)}
                          title="Delete invoice"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40 dark:hover:text-red-400"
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

      {/* Printable Invoice Preview Modal */}
      <Modal
        open={Boolean(livePreview)}
        onClose={() => setPreviewInvoice(null)}
        title={livePreview ? `Invoice ${livePreview.id}` : ''}
        subtitle={livePreview ? `Status: ${livePreview.status}` : ''}
        maxWidth="max-w-2xl"
      >
        {livePreview ? (
          <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row dark:border-slate-800">
              <div>
                <div className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  {state.settings.companyName}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {state.settings.legalName}
                  <br />
                  {state.settings.address}
                  <br />
                  Tax ID: {state.settings.taxId}
                </div>
              </div>
              <div className="text-left sm:text-right text-xs text-slate-500 dark:text-slate-400">
                <div className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">{livePreview.id}</div>
                <div className="mt-1">Issued: {formatDate(livePreview.issueDate)}</div>
                <div>Due: {formatDate(livePreview.dueDate)}</div>
                <div className="mt-1">
                  <StatusLabel status={livePreview.status} />
                </div>
              </div>
            </div>

            <div className="text-xs">
              <div className="text-slate-500 dark:text-slate-400">Bill To</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {livePreview.customerName}
              </div>
              <div className="text-slate-500 dark:text-slate-400">{livePreview.customerEmail}</div>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2">Description</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {livePreview.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{item.productName}</div>
                      <div className="font-mono text-slate-400">{item.sku}</div>
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{formatCurrency(item.unitPrice, currency)}</td>
                    <td className="py-2.5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(item.quantity * item.unitPrice, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="ml-auto w-full max-w-xs space-y-1.5 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(livePreview.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Tax ({livePreview.taxRate}%)</span>
                <span className="font-mono tabular-nums">{formatCurrency(livePreview.tax, currency)}</span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <span>Total Due</span>
                <span className="font-mono tabular-nums">{formatCurrency(livePreview.total, currency)}</span>
              </div>
            </div>

            <div className="no-print flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
              {livePreview.status !== 'Paid' ? (
                <button
                  type="button"
                  onClick={() => updateInvoiceStatus(livePreview.id, 'Paid')}
                  className={btnPrimaryClass}
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark as Paid
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => window.print()}
                className={btnSecondaryClass}
              >
                <Printer className="h-3.5 w-3.5" />
                Print Invoice
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Create Invoice Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Issue New Invoice"
        subtitle="Automatically pulls company tax ID, prefix, and default tax rate from Settings."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Customer</label>
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputClass} required>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Due Date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} required />
            </div>
          </div>

          <div>
            <label className={labelClass}>Initial Status</label>
            <select value={initialStatus} onChange={(e) => setInitialStatus(e.target.value as InvoiceStatus)} className={inputClass}>
              <option value="Sent">Sent (Open Receivable)</option>
              <option value="Draft">Draft</option>
              <option value="Paid">Paid</option>
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Line Items</label>
              <button
                type="button"
                onClick={() => setDraftItems((p) => [...p, { productId: state.products[0]?.id || '', quantity: 1 }])}
                className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer dark:text-blue-400"
              >
                + Add row
              </button>
            </div>
            <div className="space-y-2">
              {draftItems.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={item.productId}
                    onChange={(e) =>
                      setDraftItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, productId: e.target.value } : row)),
                      )
                    }
                    className={`${inputClass} flex-1`}
                  >
                    {state.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatCurrency(p.unitPrice, currency)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) =>
                      setDraftItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, quantity: Number(e.target.value) || 1 } : row)),
                      )
                    }
                    className={`${inputClass} w-20 text-right font-mono`}
                  />
                  {draftItems.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className={labelClass}>Notes / Terms</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Wire instructions included on remittance advice"
              className={inputClass}
            />
          </div>

          <div className="space-y-1 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatCurrency(draftTotals.subtotal, currency)}</span>
            </div>
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>Tax ({state.settings.defaultTaxRate}%)</span>
              <span className="font-mono tabular-nums">{formatCurrency(draftTotals.tax, currency)}</span>
            </div>
            <div className="flex justify-between pt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatCurrency(draftTotals.total, currency)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass}>
              Issue Invoice
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
