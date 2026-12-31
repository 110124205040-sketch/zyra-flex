import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { LineItem, OrderStatus, SalesOrder } from '../types/erp';
import { addDaysISO, downloadCSV, formatCurrency, formatDate, todayISO } from '../utils/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  Drawer,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  SegmentedTabs,
  StatusLabel,
} from '../components/ui/Primitives';

export function OrdersPage() {
  const {
    state,
    addOrder,
    updateOrderStatus,
    deleteOrder,
    addInvoice,
    quickCreateTarget,
    setQuickCreateTarget,
    pushToast,
  } = useErp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);

  // Create form state
  const [customerId, setCustomerId] = useState(state.customers[0]?.id || '');
  const [expectedDelivery, setExpectedDelivery] = useState(addDaysISO(7));
  const [paymentMethod, setPaymentMethod] = useState<SalesOrder['paymentMethod']>('Net 30');
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<{ productId: string; quantity: number }[]>([
    { productId: state.products[0]?.id || '', quantity: 1 },
  ]);

  useEffect(() => {
    if (quickCreateTarget === 'order') {
      setCreateOpen(true);
      setQuickCreateTarget(null);
    }
  }, [quickCreateTarget, setQuickCreateTarget]);

  const currency = state.settings.currency;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.paymentMethod.toLowerCase().includes(q);
    });
  }, [state.orders, search, statusFilter]);

  const orderTotals = useMemo(() => {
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
    const lineItems: LineItem[] = draftItems
      .map((item, idx) => {
        const prod = state.products.find((p) => p.id === item.productId);
        if (!prod || item.quantity <= 0) return null;
        return {
          id: `LI-${Date.now()}-${idx}`,
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          quantity: item.quantity,
          unitPrice: prod.unitPrice,
        };
      })
      .filter((x): x is LineItem => x !== null);

    if (lineItems.length === 0) return;

    addOrder({
      customerId: customer.id,
      customerName: customer.name,
      date: todayISO(),
      expectedDelivery,
      status: 'Pending',
      items: lineItems,
      subtotal: orderTotals.subtotal,
      tax: orderTotals.tax,
      total: orderTotals.total,
      paymentMethod,
      notes: notes.trim() || undefined,
    });
    setCreateOpen(false);
    setNotes('');
    setDraftItems([{ productId: state.products[0]?.id || '', quantity: 1 }]);
  };

  const handleConvertToInvoice = (order: SalesOrder) => {
    const customer = state.customers.find((c) => c.id === order.customerId);
    addInvoice({
      orderId: order.id,
      customerId: order.customerId,
      customerName: order.customerName,
      customerEmail: customer?.email || 'billing@example.com',
      issueDate: todayISO(),
      dueDate: addDaysISO(30),
      status: 'Sent',
      items: order.items,
      subtotal: order.subtotal,
      taxRate: state.settings.defaultTaxRate,
      tax: order.tax,
      total: order.total,
      amountPaid: 0,
      notes: `Generated from sales order ${order.id}.`,
    });
  };

  const handleExport = () => {
    downloadCSV(
      'zyra-sales-orders.csv',
      ['Order ID', 'Customer', 'Date', 'Expected Delivery', 'Payment Method', 'Status', 'Subtotal', 'Tax', 'Total'],
      filtered.map((o) => [o.id, o.customerName, o.date, o.expectedDelivery, o.paymentMethod, o.status, o.subtotal.toFixed(2), o.tax.toFixed(2), o.total.toFixed(2)]),
    );
    pushToast({ type: 'success', title: 'Exported sales orders CSV' });
  };

  const liveSelected = selectedOrder ? state.orders.find((o) => o.id === selectedOrder.id) || null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Sales Orders
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track order fulfillment, update statuses, and convert confirmed orders to invoices.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={handleExport} className={btnSecondaryClass}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryClass}>
            <Plus className="h-3.5 w-3.5" />
            New Order
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'All', label: 'All Orders', count: state.orders.length },
            { value: 'Completed', label: 'Completed', count: state.orders.filter((o) => o.status === 'Completed').length },
            { value: 'Processing', label: 'Processing', count: state.orders.filter((o) => o.status === 'Processing').length },
            { value: 'Pending', label: 'Pending', count: state.orders.filter((o) => o.status === 'Pending').length },
            { value: 'Cancelled', label: 'Cancelled', count: state.orders.filter((o) => o.status === 'Cancelled').length },
          ]}
        />
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by order ID or customer..."
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching sales orders"
          description="Try clearing your search or create a new sales order."
          actionLabel="Create Sales Order"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <th className="px-5 py-3">Order ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Expected</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                      {order.id}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                      {order.customerName}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {formatDate(order.date)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {formatDate(order.expectedDelivery)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                      {order.paymentMethod}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusLabel status={order.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(order.total, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Detail Drawer */}
      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelectedOrder(null)}
        title={liveSelected?.customerName || ''}
        subtitle={liveSelected ? `${liveSelected.id} · Issued ${formatDate(liveSelected.date)}` : ''}
      >
        {liveSelected ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-5 text-xs dark:border-slate-800">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Expected Delivery</div>
                <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {formatDate(liveSelected.expectedDelivery)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Payment Method</div>
                <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {liveSelected.paymentMethod}
                </div>
              </div>
            </div>

            <div>
              <label className={labelClass}>Update Order Status</label>
              <select
                value={liveSelected.status}
                onChange={(e) => updateOrderStatus(liveSelected.id, e.target.value as OrderStatus)}
                className={inputClass}
              >
                <option value="Pending">Pending</option>
                <option value="Processing">Processing</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <h3 className="mb-3 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Line Items ({liveSelected.items.length})
              </h3>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {liveSelected.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{item.productName}</div>
                      <div className="font-mono text-slate-500 dark:text-slate-400">
                        {item.sku} · {item.quantity} × {formatCurrency(item.unitPrice, currency)}
                      </div>
                    </div>
                    <div className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(item.quantity * item.unitPrice, currency)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(liveSelected.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Tax</span>
                <span className="font-mono tabular-nums">{formatCurrency(liveSelected.tax, currency)}</span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(liveSelected.total, currency)}</span>
              </div>
            </div>

            {liveSelected.notes ? (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                {liveSelected.notes}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleConvertToInvoice(liveSelected)}
                className={btnPrimaryClass}
              >
                Convert to Invoice
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteOrder(liveSelected.id);
                  setSelectedOrder(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* Create Sales Order Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Sales Order"
        subtitle="Select customer and add SKU line items to calculate totals automatically."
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
              <label className={labelClass}>Expected Delivery</label>
              <input
                type="date"
                value={expectedDelivery}
                onChange={(e) => setExpectedDelivery(e.target.value)}
                className={inputClass}
                required
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Payment Terms / Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as SalesOrder['paymentMethod'])}
              className={inputClass}
            >
              <option value="Net 30">Net 30</option>
              <option value="ACH">ACH</option>
              <option value="Wire Transfer">Wire Transfer</option>
              <option value="Corporate Card">Corporate Card</option>
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Order Items</label>
              <button
                type="button"
                onClick={() => setDraftItems((prev) => [...prev, { productId: state.products[0]?.id || '', quantity: 1 }])}
                className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer dark:text-blue-400"
              >
                + Add line item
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
                      aria-label="Remove item"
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
            <label className={labelClass}>Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Shipping instructions or PO reference..."
              className={inputClass}
            />
          </div>

          <div className="space-y-1 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatCurrency(orderTotals.subtotal, currency)}</span>
            </div>
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>Tax ({state.settings.defaultTaxRate}%)</span>
              <span className="font-mono tabular-nums">{formatCurrency(orderTotals.tax, currency)}</span>
            </div>
            <div className="flex justify-between pt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <span>Order Total</span>
              <span className="font-mono tabular-nums">{formatCurrency(orderTotals.total, currency)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass}>
              Create Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
