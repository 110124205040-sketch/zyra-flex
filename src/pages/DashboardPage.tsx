import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Eye,
  GripVertical,
  LayoutGrid,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { DASHBOARD_TEMPLATES, WIDGET_LIBRARY } from '../data/dashboardTemplates';
import { useErp } from '../store/ErpContext';
import type {
  DashboardLayoutConfig,
  DashboardLayoutMode,
  DashboardWidgetConfig,
  DashboardWidgetId,
  WidgetSize,
} from '../types/erp';
import { formatCurrency, formatDate } from '../utils/format';
import {
  Avatar,
  btnPrimaryClass,
  btnSecondaryClass,
  KpiCard,
  Modal,
  SegmentedTabs,
  StatusLabel,
} from '../components/ui/Primitives';

const SIZE_LABELS: Record<WidgetSize, string> = {
  sm: '1/4',
  md: '1/3',
  lg: '2/3',
  full: 'Full',
};

function getColSpanClass(size: WidgetSize, layoutMode: DashboardLayoutMode): string {
  if (layoutMode === 'two-col') {
    return size === 'full' ? 'md:col-span-2' : 'md:col-span-1';
  }
  if (layoutMode === 'three-col') {
    if (size === 'full') return 'lg:col-span-3';
    if (size === 'lg') return 'lg:col-span-2';
    return 'lg:col-span-1';
  }
  // 12-col smart grid
  switch (size) {
    case 'sm':
      return 'sm:col-span-6 xl:col-span-3';
    case 'md':
      return 'sm:col-span-6 xl:col-span-4';
    case 'lg':
      return 'sm:col-span-12 xl:col-span-8';
    case 'full':
      return 'sm:col-span-12 xl:col-span-12';
  }
}

export function DashboardPage() {
  const {
    state,
    setActivePage,
    setQuickCreateTarget,
    addPurchaseOrder,
    getActiveDashboardLayout,
    saveDashboardLayout,
    resetDashboardLayout,
  } = useErp();

  const savedLayout = getActiveDashboardLayout();
  const [editMode, setEditMode] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [draftLayout, setDraftLayout] = useState<DashboardLayoutConfig | null>(null);
  const [dragId, setDragId] = useState<DashboardWidgetId | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryCategory, setLibraryCategory] = useState<'All' | 'KPI' | 'Charts' | 'Operations' | 'Finance' | 'HR'>('All');
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [range, setRange] = useState<'6m' | '12m' | 'q4'>('12m');

  const activeLayout = draftLayout || savedLayout;
  const currency = state.settings.currency;
  const isDark = state.settings.theme === 'dark';

  const startEditing = () => {
    setDraftLayout(JSON.parse(JSON.stringify(savedLayout)) as DashboardLayoutConfig);
    setEditMode(true);
    setPreviewMode(false);
  };

  const cancelEditing = () => {
    setDraftLayout(null);
    setEditMode(false);
    setPreviewMode(false);
  };

  const handleSaveLayout = () => {
    if (draftLayout) {
      saveDashboardLayout(draftLayout);
    }
    setDraftLayout(null);
    setEditMode(false);
    setPreviewMode(false);
  };

  const handleReset = () => {
    resetDashboardLayout();
    setDraftLayout(null);
    setEditMode(false);
    setPreviewMode(false);
  };

  const updateDraft = (updater: (prev: DashboardLayoutConfig) => DashboardLayoutConfig) => {
    setDraftLayout((prev) => updater(prev || (JSON.parse(JSON.stringify(savedLayout)) as DashboardLayoutConfig)));
  };

  const handleDropWidget = (targetId: DashboardWidgetId) => {
    if (!dragId || dragId === targetId) return;
    updateDraft((prev) => {
      const list = [...prev.widgets];
      const fromIdx = list.findIndex((w) => w.id === dragId);
      const toIdx = list.findIndex((w) => w.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, widgets: list };
    });
    setDragId(null);
  };

  const moveWidget = (id: DashboardWidgetId, direction: -1 | 1) => {
    updateDraft((prev) => {
      const list = [...prev.widgets];
      const idx = list.findIndex((w) => w.id === id);
      const nextIdx = idx + direction;
      if (idx === -1 || nextIdx < 0 || nextIdx >= list.length) return prev;
      const [moved] = list.splice(idx, 1);
      list.splice(nextIdx, 0, moved);
      return { ...prev, widgets: list };
    });
  };

  const cycleWidgetSize = (id: DashboardWidgetId) => {
    const order: WidgetSize[] = ['sm', 'md', 'lg', 'full'];
    updateDraft((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => {
        if (w.id !== id) return w;
        const nextSize = order[(order.indexOf(w.size) + 1) % order.length];
        return { ...w, size: nextSize };
      }),
    }));
  };

  const removeWidget = (id: DashboardWidgetId) => {
    updateDraft((prev) => ({
      ...prev,
      widgets: prev.widgets.filter((w) => w.id !== id),
    }));
  };

  const addWidget = (id: DashboardWidgetId) => {
    const def = WIDGET_LIBRARY.find((w) => w.id === id);
    if (!def) return;
    updateDraft((prev) => {
      if (prev.widgets.some((w) => w.id === id)) return prev;
      return { ...prev, widgets: [...prev.widgets, { id, size: def.defaultSize, visible: true }] };
    });
  };

  const applyTemplate = (config: DashboardLayoutConfig) => {
    const copy = JSON.parse(JSON.stringify(config)) as DashboardLayoutConfig;
    setDraftLayout(copy);
    setEditMode(true);
    setPreviewMode(true);
    setTemplatesOpen(false);
  };

  const chartData = useMemo(() => {
    if (range === '6m') return state.monthlyHistory.slice(-6);
    if (range === 'q4') return state.monthlyHistory.slice(-3);
    return state.monthlyHistory;
  }, [state.monthlyHistory, range]);

  const metrics = useMemo(() => {
    const totalRevenueYTD = state.monthlyHistory.reduce((sum, m) => sum + m.revenue, 0);
    const totalProfitYTD = state.monthlyHistory.reduce((sum, m) => sum + m.profit, 0);
    const dec = state.monthlyHistory[state.monthlyHistory.length - 1];
    const nov = state.monthlyHistory[state.monthlyHistory.length - 2];
    const revDelta = nov ? ((dec.revenue - nov.revenue) / nov.revenue) * 100 : 0;

    const outstandingAR = state.invoices
      .filter((i) => i.status === 'Sent' || i.status === 'Overdue')
      .reduce((sum, i) => sum + (i.total - i.amountPaid), 0);
    const overdueCount = state.invoices.filter((i) => i.status === 'Overdue').length;
    const openPOValue = state.purchaseOrders
      .filter((p) => p.status !== 'Received')
      .reduce((sum, p) => sum + p.total, 0);
    const inventoryValue = state.products.reduce((sum, p) => sum + p.stock * p.costPrice, 0);
    const lowStockProducts = state.products.filter((p) => p.status !== 'In Stock');
    const pendingApprovals = state.approvals.filter((a) => a.status === 'Pending');
    const presentCount = state.employees.filter((e) => e.status === 'Active' || e.status === 'Remote').length;
    const onLeaveCount = state.employees.filter((e) => e.status === 'On Leave').length;

    return {
      totalRevenueYTD,
      decRevenue: dec?.revenue || 0,
      revDelta,
      netMargin: totalRevenueYTD ? (totalProfitYTD / totalRevenueYTD) * 100 : 0,
      outstandingAR,
      overdueCount,
      openPOValue,
      inventoryValue,
      lowStockProducts,
      pendingApprovals,
      presentCount,
      onLeaveCount,
    };
  }, [state]);

  const arAgingData = useMemo(() => {
    const paid = state.invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.total, 0);
    const sent = state.invoices.filter((i) => i.status === 'Sent').reduce((s, i) => s + i.total, 0);
    const overdue = state.invoices.filter((i) => i.status === 'Overdue').reduce((s, i) => s + i.total, 0);
    const draft = state.invoices.filter((i) => i.status === 'Draft').reduce((s, i) => s + i.total, 0);
    return [
      { label: 'Paid', amount: Math.round(paid) },
      { label: 'Open', amount: Math.round(sent) },
      { label: 'Overdue', amount: Math.round(overdue) },
      { label: 'Draft', amount: Math.round(draft) },
    ];
  }, [state.invoices]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    state.expenses
      .filter((e) => e.status !== 'Rejected')
      .forEach((e) => map.set(e.category, (map.get(e.category) || 0) + e.amount));
    return Array.from(map.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [state.expenses]);

  const handleQuickReorder = (productId: string) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    const qty = Math.max(prod.reorderLevel * 2 - prod.stock, 15);
    addPurchaseOrder({
      vendorId: prod.supplierId,
      vendorName: prod.supplierName,
      date: new Date().toISOString().slice(0, 10),
      expectedDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      status: 'Ordered',
      items: [{ productId: prod.id, productName: prod.name, sku: prod.sku, quantity: qty, unitCost: prod.costPrice }],
      total: qty * prod.costPrice,
      notes: `Auto-generated restock order for ${prod.sku}`,
    });
  };

  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
  };

  const gridClass =
    activeLayout.layoutMode === 'two-col'
      ? 'grid grid-cols-1 gap-4 md:grid-cols-2'
      : activeLayout.layoutMode === 'three-col'
        ? 'grid grid-cols-1 gap-4 lg:grid-cols-3'
        : 'grid grid-cols-1 gap-4 sm:grid-cols-12';

  const renderWidgetContent = (widget: DashboardWidgetConfig) => {
    switch (widget.id) {
      case 'kpi-revenue':
        return (
          <KpiCard
            label="Revenue (December)"
            value={formatCurrency(metrics.decRevenue, currency)}
            delta={`${metrics.revDelta >= 0 ? '+' : ''}${metrics.revDelta.toFixed(1)}%`}
            positive={metrics.revDelta >= 0}
            meta={`YTD Total: ${formatCurrency(metrics.totalRevenueYTD, currency, true)}`}
            onClick={() => setActivePage('analytics')}
          />
        );
      case 'kpi-margin':
        return (
          <KpiCard
            label="Net Operating Margin"
            value={`${metrics.netMargin.toFixed(1)}%`}
            delta="+2.4 pts"
            positive
            meta={`${state.orders.length} active sales orders`}
            onClick={() => setActivePage('finance')}
          />
        );
      case 'kpi-receivables':
        return (
          <KpiCard
            label="Outstanding Receivables"
            value={formatCurrency(metrics.outstandingAR, currency)}
            delta={metrics.overdueCount > 0 ? `${metrics.overdueCount} overdue` : 'Current'}
            positive={metrics.overdueCount === 0}
            meta={`${state.invoices.length} invoices across ${state.customers.length} accounts`}
            onClick={() => setActivePage('invoices')}
          />
        );
      case 'kpi-inventory':
        return (
          <KpiCard
            label="Inventory Valuation"
            value={formatCurrency(metrics.inventoryValue, currency)}
            delta={`${metrics.lowStockProducts.length} alerts`}
            positive={metrics.lowStockProducts.length === 0}
            meta={`Open POs: ${formatCurrency(metrics.openPOValue, currency, true)}`}
            onClick={() => setActivePage('inventory')}
          />
        );
      case 'kpi-headcount':
        return (
          <KpiCard
            label="Employees Present Today"
            value={`${metrics.presentCount} / ${state.employees.length}`}
            delta={metrics.onLeaveCount > 0 ? `${metrics.onLeaveCount} on leave` : 'Full team'}
            positive={metrics.onLeaveCount <= 1}
            meta="Active in-office and remote staff"
            onClick={() => setActivePage('hr')}
          />
        );
      case 'kpi-approvals':
        return (
          <KpiCard
            label="Pending Approvals"
            value={String(metrics.pendingApprovals.length)}
            delta={metrics.pendingApprovals.length > 0 ? 'Action needed' : 'All clear'}
            positive={metrics.pendingApprovals.length === 0}
            meta="Leave, purchase, and expense requests"
            onClick={() => setActivePage('approvals')}
          />
        );
      case 'chart-rev-exp':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Revenue vs Operating Expenses
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Monthly financial comparison</p>
              </div>
              <SegmentedTabs
                value={range}
                onChange={setRange}
                options={[
                  { value: 'q4', label: 'Q4' },
                  { value: '6m', label: '6M' },
                  { value: '12m', label: '12M' },
                ]}
              />
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                  <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown, n: unknown) => [formatCurrency(Number(v), currency), n === 'revenue' ? 'Revenue' : 'Expenses']} />
                  <Area type="monotone" dataKey="revenue" stroke="var(--zyra-accent)" strokeWidth={2.2} fill="var(--zyra-accent)" fillOpacity={0.14} />
                  <Area type="monotone" dataKey="expenses" stroke="#64748B" strokeWidth={1.8} fill="#64748B" fillOpacity={0.09} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      case 'chart-ar-aging':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Receivables Breakdown</h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">Invoice ledger totals by status</p>
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={arAgingData} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                  <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [formatCurrency(Number(v), currency), 'Amount']} />
                  <Bar dataKey="amount" fill="var(--zyra-accent)" radius={[5, 5, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              {arAgingData.map((row) => (
                <div key={row.label} className="flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{row.label}</span>
                  <span className="font-mono font-medium tabular-nums">{formatCurrency(row.amount, currency)}</span>
                </div>
              ))}
            </div>
          </div>
        );
      case 'chart-sales-orders':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Sales Order Velocity</h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">Confirmed monthly orders (FY2026)</p>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                  <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="orders" name="Orders" stroke="var(--zyra-accent)" strokeWidth={2.4} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      case 'chart-dept-spend':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Operating Spend by Category</h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">Approved & pending operating ledger</p>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expenseByCategory} layout="vertical" margin={{ left: 16, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridColor} />
                  <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="category" width={110} tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [formatCurrency(Number(v), currency), 'Spend']} />
                  <Bar dataKey="total" fill="var(--zyra-accent)" radius={[0, 5, 5, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      case 'table-recent-invoices':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Recent Invoices</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Latest billing activity</p>
              </div>
              <button type="button" onClick={() => setActivePage('invoices')} className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-6 py-2.5">Invoice</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Due</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-6 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {state.invoices.slice(0, 5).map((inv) => (
                    <tr key={inv.id} onClick={() => setActivePage('invoices')} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-mono text-xs font-medium text-slate-900 dark:text-slate-100">{inv.id}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{inv.customerName}</td>
                      <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">{formatDate(inv.dueDate, state.settings.dateFormat)}</td>
                      <td className="px-4 py-3"><StatusLabel status={inv.status} /></td>
                      <td className="px-6 py-3 text-right font-mono text-xs font-medium tabular-nums">{formatCurrency(inv.total, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      case 'list-low-stock':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Replenishment Queue</h2>
              <button type="button" onClick={() => setActivePage('inventory')} className="text-xs font-medium text-accent hover:underline cursor-pointer">Inventory</button>
            </div>
            <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
              {metrics.lowStockProducts.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-slate-500">All SKUs are above reorder levels.</div>
              ) : (
                metrics.lowStockProducts.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{p.name}</div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        {p.sku} · <span className={p.stock === 0 ? 'text-red-600' : 'text-amber-600'}>{p.stock}/{p.reorderLevel} min</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleQuickReorder(p.id)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[var(--zyra-accent)] hover:text-accent cursor-pointer dark:border-slate-700 dark:text-slate-200"
                    >
                      Reorder
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      case 'list-pending-approvals':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Approval Queue</h2>
              <button type="button" onClick={() => setActivePage('approvals')} className="text-xs font-medium text-accent hover:underline cursor-pointer">Review</button>
            </div>
            <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
              {metrics.pendingApprovals.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-slate-500">No pending requests in queue.</div>
              ) : (
                metrics.pendingApprovals.slice(0, 4).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setActivePage('approvals')}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{a.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{a.type} · {a.requester}</div>
                    </div>
                    <StatusLabel status={a.priority} />
                  </button>
                ))
              )}
            </div>
          </div>
        );
      case 'list-upcoming-events':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Upcoming Schedule</h2>
              <button type="button" onClick={() => setActivePage('calendar')} className="text-xs font-medium text-accent hover:underline cursor-pointer">Calendar</button>
            </div>
            <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.calendarEvents.slice(0, 4).map((evt) => (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => setActivePage('calendar')}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{evt.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(evt.date, state.settings.dateFormat)} · {evt.category}
                    </div>
                  </div>
                  {evt.time ? <span className="font-mono text-xs text-slate-400 tabular-nums">{evt.time}</span> : null}
                </button>
              ))}
            </div>
          </div>
        );
      case 'list-team-attendance':
        return (
          <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Team Availability</h2>
              <button type="button" onClick={() => setActivePage('hr')} className="text-xs font-medium text-accent hover:underline cursor-pointer">Employees</button>
            </div>
            <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.employees.slice(0, 5).map((emp) => (
                <div key={emp.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={emp.name} src={emp.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{emp.name}</div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">{emp.role}</div>
                    </div>
                  </div>
                  <StatusLabel status={emp.status} />
                </div>
              ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const filteredLibrary = WIDGET_LIBRARY.filter(
    (w) => libraryCategory === 'All' || w.category === libraryCategory,
  );

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Executive Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {activeLayout.templateName} layout · {state.settings.activeRole} view · {state.settings.legalName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editMode ? (
            <>
              <button type="button" onClick={() => setTemplatesOpen(true)} className={btnSecondaryClass}>
                <LayoutGrid className="h-3.5 w-3.5" />
                Templates
              </button>
              <button type="button" onClick={startEditing} className={btnSecondaryClass}>
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Customize
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePage('invoices');
                  setQuickCreateTarget('invoice');
                }}
                className={btnPrimaryClass}
              >
                <Plus className="h-3.5 w-3.5" />
                New Invoice
              </button>
            </>
          ) : (
            <>
              <SegmentedTabs<DashboardLayoutMode>
                value={activeLayout.layoutMode}
                onChange={(mode) => updateDraft((prev) => ({ ...prev, layoutMode: mode }))}
                options={[
                  { value: 'grid', label: 'Grid' },
                  { value: 'two-col', label: '2-Col' },
                  { value: 'three-col', label: '3-Col' },
                ]}
              />
              <button type="button" onClick={() => setLibraryOpen(true)} className={btnSecondaryClass}>
                <Plus className="h-3.5 w-3.5" />
                Add Widget
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode((p) => !p)}
                className={btnSecondaryClass}
              >
                <Eye className="h-3.5 w-3.5" />
                {previewMode ? 'Edit Controls' : 'Preview'}
              </button>
              <button type="button" onClick={handleReset} className={btnSecondaryClass}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button type="button" onClick={cancelEditing} className={btnSecondaryClass}>
                Cancel
              </button>
              <button type="button" onClick={handleSaveLayout} className={btnPrimaryClass}>
                <Save className="h-3.5 w-3.5" />
                Save Layout
              </button>
            </>
          )}
        </div>
      </div>

      {editMode ? (
        <div className="rounded-lg border border-[var(--zyra-accent)]/30 bg-accent-soft px-4 py-2.5 text-xs text-slate-800 dark:text-slate-200">
          {previewMode
            ? 'Previewing unsaved dashboard layout. Click Save Layout to keep changes for your active role.'
            : 'Customize Mode: Drag widgets by the handle to reorder, use arrows on touch devices, cycle widths, or add/remove widgets from the library.'}
        </div>
      ) : null}

      {/* Widget Canvas */}
      <div className={gridClass}>
        {activeLayout.widgets.map((widget, idx) => {
          const def = WIDGET_LIBRARY.find((w) => w.id === widget.id);
          const spanClass = getColSpanClass(widget.size, activeLayout.layoutMode);
          const showControls = editMode && !previewMode;
          return (
            <div
              key={widget.id}
              draggable={showControls}
              onDragStart={() => setDragId(widget.id)}
              onDragOver={(e) => {
                if (showControls) e.preventDefault();
              }}
              onDrop={() => {
                if (showControls) handleDropWidget(widget.id);
              }}
              onDragEnd={() => setDragId(null)}
              className={`${spanClass} flex flex-col transition-opacity ${dragId === widget.id ? 'opacity-50' : 'opacity-100'} ${
                showControls ? 'rounded-xl ring-1 ring-dashed ring-[var(--zyra-accent)]/50 p-1' : ''
              }`}
            >
              {showControls ? (
                <div className="mb-1.5 flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] dark:bg-slate-800">
                  <div className="flex items-center gap-1.5 font-medium text-slate-700 truncate dark:text-slate-200">
                    <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-slate-400" />
                    <span className="truncate">{def?.title || widget.id}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveWidget(widget.id, -1)}
                      aria-label="Move widget up"
                      className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer dark:hover:bg-slate-700"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeLayout.widgets.length - 1}
                      onClick={() => moveWidget(widget.id, 1)}
                      aria-label="Move widget down"
                      className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer dark:hover:bg-slate-700"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleWidgetSize(widget.id)}
                      className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-700 hover:text-accent cursor-pointer dark:bg-slate-700 dark:text-slate-200"
                    >
                      {SIZE_LABELS[widget.size]}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeWidget(widget.id)}
                      aria-label={`Remove ${def?.title}`}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ) : null}
              <div className="flex-1">{renderWidgetContent(widget)}</div>
            </div>
          );
        })}
      </div>

      {/* Widget Library Modal */}
      <Modal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title="Widget Library"
        subtitle="Add operational, financial, or HR widgets to your current dashboard layout."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <SegmentedTabs
            value={libraryCategory}
            onChange={setLibraryCategory}
            options={[
              { value: 'All', label: 'All' },
              { value: 'KPI', label: 'KPI' },
              { value: 'Charts', label: 'Charts' },
              { value: 'Finance', label: 'Finance' },
              { value: 'Operations', label: 'Operations' },
              { value: 'HR', label: 'HR' },
            ]}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredLibrary.map((item) => {
              const added = activeLayout.widgets.some((w) => w.id === item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </h3>
                      <span className="text-[11px] text-slate-400">{item.category}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
                  </div>
                  <div className="mt-3">
                    {added ? (
                      <button
                        type="button"
                        onClick={() => removeWidget(item.id)}
                        className="text-xs font-medium text-red-600 hover:underline cursor-pointer dark:text-red-400"
                      >
                        Remove from layout
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addWidget(item.id)}
                        className={btnPrimaryClass}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Widget
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Department Dashboard Templates Modal */}
      <Modal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        title="Department Dashboard Templates"
        subtitle="Preview a tailored template and customize or save it to your active role."
        maxWidth="max-w-2xl"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {DASHBOARD_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {tpl.name}
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400">
                    {tpl.config.widgets.length} widgets
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {tpl.description}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyTemplate(tpl.config)}
                  className={btnPrimaryClass}
                >
                  Preview & Apply
                </button>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
