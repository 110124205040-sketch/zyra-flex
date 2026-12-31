import { useMemo, useState } from 'react';
import {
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
import { Download, FileSpreadsheet, Printer, Search } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import { downloadCSV, formatCurrency, formatDate, formatNumber } from '../utils/format';
import { btnPrimaryClass, btnSecondaryClass, inputClass, KpiCard, labelClass, SegmentedTabs } from '../components/ui/Primitives';

type ReportTab = 'builder' | 'pnl' | 'sales' | 'inventory' | 'tax';
type BuilderCategory = 'Sales Orders' | 'Invoices' | 'Inventory' | 'HR Directory' | 'Finance Expenses';

interface ColumnDef {
  key: string;
  label: string;
  numeric?: boolean;
}

const BUILDER_COLUMNS: Record<BuilderCategory, ColumnDef[]> = {
  'Sales Orders': [
    { key: 'id', label: 'Order ID' },
    { key: 'customerName', label: 'Customer' },
    { key: 'date', label: 'Order Date' },
    { key: 'expectedDelivery', label: 'Expected Delivery' },
    { key: 'paymentMethod', label: 'Payment Method' },
    { key: 'status', label: 'Status' },
    { key: 'total', label: 'Total', numeric: true },
  ],
  Invoices: [
    { key: 'id', label: 'Invoice ID' },
    { key: 'customerName', label: 'Customer' },
    { key: 'issueDate', label: 'Issue Date' },
    { key: 'dueDate', label: 'Due Date' },
    { key: 'status', label: 'Status' },
    { key: 'tax', label: 'Tax', numeric: true },
    { key: 'total', label: 'Total', numeric: true },
    { key: 'balance', label: 'Balance Due', numeric: true },
  ],
  Inventory: [
    { key: 'sku', label: 'SKU' },
    { key: 'name', label: 'Product' },
    { key: 'category', label: 'Category' },
    { key: 'warehouse', label: 'Warehouse' },
    { key: 'supplierName', label: 'Supplier' },
    { key: 'stock', label: 'Units', numeric: true },
    { key: 'costPrice', label: 'Cost', numeric: true },
    { key: 'unitPrice', label: 'Price', numeric: true },
    { key: 'status', label: 'Status' },
  ],
  'HR Directory': [
    { key: 'id', label: 'Employee ID' },
    { key: 'name', label: 'Name' },
    { key: 'role', label: 'Title' },
    { key: 'department', label: 'Department' },
    { key: 'location', label: 'Location' },
    { key: 'startDate', label: 'Start Date' },
    { key: 'status', label: 'Status' },
    { key: 'salary', label: 'Annual Salary', numeric: true },
  ],
  'Finance Expenses': [
    { key: 'id', label: 'Expense ID' },
    { key: 'date', label: 'Date' },
    { key: 'category', label: 'Category' },
    { key: 'vendor', label: 'Vendor' },
    { key: 'paymentMethod', label: 'Method' },
    { key: 'status', label: 'Status' },
    { key: 'amount', label: 'Amount', numeric: true },
  ],
};

export function ReportsPage() {
  const { state, pushToast } = useErp();
  const [tab, setTab] = useState<ReportTab>('builder');
  const currency = state.settings.currency;
  const dateFmt = state.settings.dateFormat;
  const isDark = state.settings.theme === 'dark';

  // Custom report builder state
  const [category, setCategory] = useState<BuilderCategory>('Sales Orders');
  const [selectedCols, setSelectedCols] = useState<string[]>(
    BUILDER_COLUMNS['Sales Orders'].map((c) => c.key),
  );
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState('2026-12-31');

  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
  };

  const handleCategoryChange = (next: BuilderCategory) => {
    setCategory(next);
    setSelectedCols(BUILDER_COLUMNS[next].map((c) => c.key));
    setStatusFilter('All');
    setSearchFilter('');
  };

  const toggleColumn = (key: string) => {
    setSelectedCols((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  const builderRows = useMemo(() => {
    let rows: Record<string, string | number>[] = [];
    if (category === 'Sales Orders') {
      rows = state.orders.map((o) => ({
        id: o.id,
        customerName: o.customerName,
        date: o.date,
        expectedDelivery: o.expectedDelivery,
        paymentMethod: o.paymentMethod,
        status: o.status,
        total: o.total,
        _date: o.date,
      }));
    } else if (category === 'Invoices') {
      rows = state.invoices.map((i) => ({
        id: i.id,
        customerName: i.customerName,
        issueDate: i.issueDate,
        dueDate: i.dueDate,
        status: i.status,
        tax: i.tax,
        total: i.total,
        balance: Math.max(0, i.total - i.amountPaid),
        _date: i.issueDate,
      }));
    } else if (category === 'Inventory') {
      rows = state.products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        warehouse: p.warehouse,
        supplierName: p.supplierName,
        stock: p.stock,
        costPrice: p.costPrice,
        unitPrice: p.unitPrice,
        status: p.status,
        _date: p.lastUpdated,
      }));
    } else if (category === 'HR Directory') {
      rows = state.employees.map((e) => ({
        id: e.id,
        name: e.name,
        role: e.role,
        department: e.department,
        location: e.location,
        startDate: e.startDate,
        status: e.status,
        salary: e.salary,
        _date: '',
      }));
    } else {
      rows = state.expenses.map((e) => ({
        id: e.id,
        date: e.date,
        category: e.category,
        vendor: e.vendor,
        paymentMethod: e.paymentMethod,
        status: e.status,
        amount: e.amount,
        _date: e.date,
      }));
    }

    const q = searchFilter.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'All' && String(r.status) !== statusFilter) return false;
      if (r._date) {
        if (startDate && String(r._date) < startDate) return false;
        if (endDate && String(r._date) > endDate) return false;
      }
      if (!q) return true;
      return Object.values(r).some((val) => String(val).toLowerCase().includes(q));
    });
  }, [category, state, statusFilter, searchFilter, startDate, endDate]);

  const statusOptions = useMemo(() => {
    const map: Record<BuilderCategory, string[]> = {
      'Sales Orders': ['All', 'Completed', 'Processing', 'Pending', 'Cancelled'],
      Invoices: ['All', 'Paid', 'Sent', 'Overdue', 'Draft'],
      Inventory: ['All', 'In Stock', 'Low Stock', 'Out of Stock'],
      'HR Directory': ['All', 'Active', 'Remote', 'On Leave'],
      'Finance Expenses': ['All', 'Approved', 'Pending', 'Rejected'],
    };
    return map[category];
  }, [category]);

  const activeColDefs = useMemo(
    () => BUILDER_COLUMNS[category].filter((c) => selectedCols.includes(c.key)),
    [category, selectedCols],
  );

  const formatCellValue = (col: ColumnDef, val: string | number | undefined) => {
    if (val === undefined || val === null) return '—';
    if (['total', 'tax', 'balance', 'costPrice', 'unitPrice', 'salary', 'amount'].includes(col.key)) {
      return formatCurrency(Number(val), currency);
    }
    if (['date', 'expectedDelivery', 'issueDate', 'dueDate', 'startDate'].includes(col.key)) {
      return formatDate(String(val), dateFmt);
    }
    if (col.key === 'stock') return formatNumber(Number(val));
    return String(val);
  };

  const totals = useMemo(() => {
    const rev = state.monthlyHistory.reduce((s, m) => s + m.revenue, 0);
    const exp = state.monthlyHistory.reduce((s, m) => s + m.expenses, 0);
    const profit = rev - exp;
    const margin = rev ? (profit / rev) * 100 : 0;
    const orders = state.monthlyHistory.reduce((s, m) => s + m.orders, 0);
    const taxCollected = state.invoices.filter((i) => i.status !== 'Draft').reduce((s, i) => s + i.tax, 0);
    const invCost = state.products.reduce((s, p) => s + p.stock * p.costPrice, 0);
    const invRetail = state.products.reduce((s, p) => s + p.stock * p.unitPrice, 0);
    return { rev, exp, profit, margin, orders, taxCollected, invCost, invRetail };
  }, [state]);

  const inventoryByCategory = useMemo(() => {
    const map = new Map<string, { category: string; costValue: number; retailValue: number; units: number }>();
    state.products.forEach((p) => {
      const existing = map.get(p.category) || { category: p.category, costValue: 0, retailValue: 0, units: 0 };
      existing.costValue += p.stock * p.costPrice;
      existing.retailValue += p.stock * p.unitPrice;
      existing.units += p.stock;
      map.set(p.category, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.retailValue - a.retailValue);
  }, [state.products]);

  const handleExportActive = () => {
    if (tab === 'builder') {
      downloadCSV(
        `zyra-${category.toLowerCase().replace(/\s+/g, '-')}-custom-report.csv`,
        activeColDefs.map((c) => c.label),
        builderRows.map((row) => activeColDefs.map((c) => row[c.key])),
      );
      pushToast({ type: 'success', title: `Exported custom ${category} CSV (${builderRows.length} rows)` });
      return;
    }
    if (tab === 'pnl' || tab === 'sales') {
      downloadCSV(
        `zyra-${tab}-report-2026.csv`,
        ['Month', 'Revenue', 'Prev Year Revenue', 'Expenses', 'Net Profit', 'Orders'],
        state.monthlyHistory.map((m) => [m.month, m.revenue, m.prevYearRevenue, m.expenses, m.profit, m.orders]),
      );
    } else if (tab === 'inventory') {
      downloadCSV(
        'zyra-inventory-valuation.csv',
        ['Category', 'Units', 'Cost Value', 'Retail Value'],
        inventoryByCategory.map((r) => [r.category, r.units, r.costValue, r.retailValue]),
      );
    } else {
      downloadCSV(
        'zyra-tax-summary.csv',
        ['Invoice ID', 'Customer', 'Taxable Subtotal', 'Tax Rate %', 'Tax Collected', 'Status'],
        state.invoices.map((i) => [i.id, i.customerName, i.subtotal.toFixed(2), i.taxRate, i.tax.toFixed(2), i.status]),
      );
    }
    pushToast({ type: 'success', title: `Exported ${tab.toUpperCase()} report CSV` });
  };

  const downloadSamplePack = (preset: 'exec' | 'lowstock' | 'ar') => {
    if (preset === 'exec') {
      downloadCSV(
        'zyra-sample-executive-pnl-2026.csv',
        ['Month', 'Revenue 2026', 'Revenue 2025', 'Expenses', 'Net Profit', 'Orders'],
        state.monthlyHistory.map((m) => [m.month, m.revenue, m.prevYearRevenue, m.expenses, m.profit, m.orders]),
      );
      pushToast({ type: 'success', title: 'Downloaded Executive P&L sample report' });
    } else if (preset === 'lowstock') {
      const items = state.products.filter((p) => p.status !== 'In Stock');
      downloadCSV(
        'zyra-sample-replenishment-alert.csv',
        ['SKU', 'Product', 'Warehouse', 'Stock', 'Reorder Level', 'Supplier', 'Status'],
        items.map((p) => [p.sku, p.name, p.warehouse, p.stock, p.reorderLevel, p.supplierName, p.status]),
      );
      pushToast({ type: 'success', title: 'Downloaded Low Stock Alert sample report' });
    } else {
      const open = state.invoices.filter((i) => i.status === 'Sent' || i.status === 'Overdue');
      downloadCSV(
        'zyra-sample-open-receivables.csv',
        ['Invoice', 'Customer', 'Issue Date', 'Due Date', 'Status', 'Balance Due'],
        open.map((i) => [i.id, i.customerName, i.issueDate, i.dueDate, i.status, (i.total - i.amountPaid).toFixed(2)]),
      );
      pushToast({ type: 'success', title: 'Downloaded Open Receivables sample report' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Reports & Report Builder
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Build custom cross-module reports or inspect ready-made financial, velocity, inventory, and tax statements.
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => window.print()} className={btnSecondaryClass}>
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
          <button type="button" onClick={handleExportActive} className={btnPrimaryClass}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="no-print">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'builder', label: 'Custom Builder' },
            { value: 'pnl', label: 'Profit & Loss' },
            { value: 'sales', label: 'Sales Velocity' },
            { value: 'inventory', label: 'Inventory Valuation' },
            { value: 'tax', label: 'Tax Summary' },
          ]}
        />
      </div>

      {tab === 'builder' ? (
        <div className="space-y-5">
          {/* Controls */}
          <div className="no-print rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-[#111827]">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className={labelClass}>Report Category</label>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as BuilderCategory)}
                  className={inputClass}
                >
                  {(Object.keys(BUILDER_COLUMNS) as BuilderCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Status Filter</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={inputClass}
                >
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Search Filter</label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Keyword..."
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                Visible Columns ({activeColDefs.length} of {BUILDER_COLUMNS[category].length})
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {BUILDER_COLUMNS[category].map((col) => {
                  const checked = selectedCols.includes(col.key);
                  return (
                    <label
                      key={col.key}
                      className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleColumn(col.key)}
                        className="h-3.5 w-3.5 rounded border-slate-300 accent-[var(--zyra-accent)]"
                      />
                      <span>{col.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Preview Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Live Preview: {category}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {builderRows.length} matching records · {activeColDefs.length} selected columns
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                    {activeColDefs.map((col) => (
                      <th
                        key={col.key}
                        className={`px-4 py-3 whitespace-nowrap ${col.numeric ? 'text-right' : ''}`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {builderRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={activeColDefs.length}
                        className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        No records match the current date or search filters.
                      </td>
                    </tr>
                  ) : (
                    builderRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        {activeColDefs.map((col) => (
                          <td
                            key={col.key}
                            className={`px-4 py-3 text-xs whitespace-nowrap ${
                              col.numeric
                                ? 'text-right font-mono tabular-nums text-slate-900 dark:text-slate-100'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {formatCellValue(col, row[col.key])}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Ready-made sample reports */}
          <div className="no-print rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Downloadable Sample Packs
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              One-click CSV exports generated from your current browser workspace data.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => downloadSamplePack('exec')}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-4 py-3 text-left transition-colors hover:border-[var(--zyra-accent)] cursor-pointer dark:border-slate-700"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Executive P&L 2026</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">12-month YoY summary</div>
                </div>
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-accent" />
              </button>
              <button
                type="button"
                onClick={() => downloadSamplePack('lowstock')}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-4 py-3 text-left transition-colors hover:border-[var(--zyra-accent)] cursor-pointer dark:border-slate-700"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Replenishment Queue</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Low & out-of-stock SKUs</div>
                </div>
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-accent" />
              </button>
              <button
                type="button"
                onClick={() => downloadSamplePack('ar')}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-4 py-3 text-left transition-colors hover:border-[var(--zyra-accent)] cursor-pointer dark:border-slate-700"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Open Receivables</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Sent & overdue invoices</div>
                </div>
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-accent" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'pnl' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Annual Revenue" value={formatCurrency(totals.rev, currency)} meta="Jan – Dec 2026" />
            <KpiCard label="Annual Expenses" value={formatCurrency(totals.exp, currency)} meta="Operating costs & payroll" />
            <KpiCard label="Net Operating Profit" value={formatCurrency(totals.profit, currency)} meta="Before corporate tax" />
            <KpiCard label="Profit Margin" value={`${totals.margin.toFixed(1)}%`} meta="Full year blended margin" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
            <h2 className="mb-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Monthly Profit & Loss Comparison
            </h2>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={state.monthlyHistory}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                  <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 12 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => formatCurrency(Number(v), currency)} />
                  <Bar dataKey="revenue" name="Revenue" fill="var(--zyra-accent)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="profit" name="Net Profit" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'sales' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard label="Annual Order Volume" value={formatNumber(totals.orders)} meta="Confirmed shipments in 2026" />
            <KpiCard label="Average Order Value" value={formatCurrency(totals.rev / Math.max(totals.orders, 1), currency)} meta="Blended across segments" />
            <KpiCard label="Peak Month" value="December" meta={formatCurrency(state.monthlyHistory[11]?.revenue || 0, currency)} />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
            <h2 className="mb-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Order Volume Trajectory
            </h2>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={state.monthlyHistory}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                  <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="orders" name="Orders" stroke="var(--zyra-accent)" strokeWidth={2.5} dot={{ r: 3.5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'inventory' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard label="Cost Basis Valuation" value={formatCurrency(totals.invCost, currency)} meta="Capital tied in warehouse stock" />
            <KpiCard label="Retail Valuation" value={formatCurrency(totals.invRetail, currency)} meta="Expected gross sell-through" />
            <KpiCard label="Unrealized Gross Margin" value={formatCurrency(totals.invRetail - totals.invCost, currency)} meta="Potential gross profit on hand" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
            <h2 className="mb-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Valuation by Product Category
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-3">Category</th>
                    <th className="py-3 text-right">Units On Hand</th>
                    <th className="py-3 text-right">Cost Value</th>
                    <th className="py-3 text-right">Retail Value</th>
                    <th className="py-3 text-right">Potential Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {inventoryByCategory.map((row) => (
                    <tr key={row.category}>
                      <td className="py-3 font-medium text-slate-900 dark:text-slate-100">{row.category}</td>
                      <td className="py-3 text-right font-mono text-xs tabular-nums">{formatNumber(row.units)}</td>
                      <td className="py-3 text-right font-mono text-xs tabular-nums">{formatCurrency(row.costValue, currency)}</td>
                      <td className="py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(row.retailValue, currency)}</td>
                      <td className="py-3 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(row.retailValue - row.costValue, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'tax' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard label="Configured Tax Rate" value={`${state.settings.defaultTaxRate}%`} meta="Applied to new invoices & orders" />
            <KpiCard label="Tax Liability (Issued)" value={formatCurrency(totals.taxCollected, currency)} meta="Excludes draft invoices" />
            <KpiCard label="Tax ID / EIN" value={state.settings.taxId} meta={state.settings.legalName} />
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                    <th className="px-5 py-3">Invoice</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3 text-right">Taxable Subtotal</th>
                    <th className="px-4 py-3 text-right">Rate</th>
                    <th className="px-5 py-3 text-right">Tax Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {state.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-5 py-3 font-mono text-xs font-medium text-slate-900 dark:text-slate-100">{inv.id}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{inv.customerName}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{formatCurrency(inv.subtotal, currency)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{inv.taxRate}%</td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(inv.tax, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
