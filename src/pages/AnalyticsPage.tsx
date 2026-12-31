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
import { useErp } from '../store/ErpContext';
import { formatCurrency, formatNumber } from '../utils/format';
import { KpiCard, SegmentedTabs } from '../components/ui/Primitives';

export function AnalyticsPage() {
  const { state, setActivePage } = useErp();
  const [range, setRange] = useState<'q4' | '6m' | '12m'>('12m');
  const currency = state.settings.currency;
  const isDark = state.settings.theme === 'dark';

  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
  };

  const history = useMemo(() => {
    if (range === 'q4') return state.monthlyHistory.slice(-3);
    if (range === '6m') return state.monthlyHistory.slice(-6);
    return state.monthlyHistory;
  }, [state.monthlyHistory, range]);

  const comparisons = useMemo(() => {
    const curr = state.monthlyHistory[state.monthlyHistory.length - 1];
    const prev = state.monthlyHistory[state.monthlyHistory.length - 2];
    const revMoM = prev?.revenue ? ((curr.revenue - prev.revenue) / prev.revenue) * 100 : 0;
    const profitMoM = prev?.profit ? ((curr.profit - prev.profit) / prev.profit) * 100 : 0;
    const ordersMoM = prev?.orders ? ((curr.orders - prev.orders) / prev.orders) * 100 : 0;

    const rev2026 = state.monthlyHistory.reduce((s, m) => s + m.revenue, 0);
    const rev2025 = state.monthlyHistory.reduce((s, m) => s + m.prevYearRevenue, 0);
    const revYoY = rev2025 ? ((rev2026 - rev2025) / rev2025) * 100 : 0;

    const invCost = state.products.reduce((s, p) => s + p.stock * p.costPrice, 0);
    const invRetail = state.products.reduce((s, p) => s + p.stock * p.unitPrice, 0);
    const potentialMargin = invRetail ? ((invRetail - invCost) / invRetail) * 100 : 0;

    return { curr, prev, revMoM, profitMoM, ordersMoM, rev2026, rev2025, revYoY, invCost, invRetail, potentialMargin };
  }, [state]);

  const departmentStats = useMemo(() => {
    const map = new Map<string, { dept: string; headcount: number; payroll: number }>();
    state.employees.forEach((e) => {
      const existing = map.get(e.department) || { dept: e.department, headcount: 0, payroll: 0 };
      existing.headcount += 1;
      existing.payroll += e.salary;
      map.set(e.department, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.payroll - a.payroll);
  }, [state.employees]);

  const growthSeries = useMemo(
    () =>
      history.map((m, idx) => {
        const prevRev = idx > 0 ? history[idx - 1].revenue : m.prevYearRevenue;
        const yoy = m.prevYearRevenue ? ((m.revenue - m.prevYearRevenue) / m.prevYearRevenue) * 100 : 0;
        const mom = prevRev ? ((m.revenue - prevRev) / prevRev) * 100 : 0;
        return { month: m.month, yoy: Number(yoy.toFixed(1)), mom: Number(mom.toFixed(1)) };
      }),
    [history],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Business Performance Comparison
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Compare month-over-month, year-over-year, department spend, and inventory yield across FY2025–2026.
          </p>
        </div>
        <SegmentedTabs
          value={range}
          onChange={setRange}
          options={[
            { value: 'q4', label: 'Q4' },
            { value: '6m', label: '6 Months' },
            { value: '12m', label: '12 Months' },
          ]}
        />
      </div>

      {/* Comparison KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Dec vs Nov Revenue"
          value={formatCurrency(comparisons.curr.revenue, currency)}
          delta={`${comparisons.revMoM >= 0 ? '+' : ''}${comparisons.revMoM.toFixed(1)}%`}
          positive={comparisons.revMoM >= 0}
          meta={`Previous month: ${formatCurrency(comparisons.prev.revenue, currency)}`}
          onClick={() => setActivePage('orders')}
        />
        <KpiCard
          label="FY2026 vs FY2025 Revenue"
          value={formatCurrency(comparisons.rev2026, currency, true)}
          delta={`+${comparisons.revYoY.toFixed(1)}% YoY`}
          positive={comparisons.revYoY >= 0}
          meta={`FY2025 total: ${formatCurrency(comparisons.rev2025, currency, true)}`}
          onClick={() => setActivePage('reports')}
        />
        <KpiCard
          label="Monthly Profit Trend"
          value={formatCurrency(comparisons.curr.profit, currency)}
          delta={`${comparisons.profitMoM >= 0 ? '+' : ''}${comparisons.profitMoM.toFixed(1)}%`}
          positive={comparisons.profitMoM >= 0}
          meta={`vs ${formatCurrency(comparisons.prev.profit, currency)} in Nov`}
          onClick={() => setActivePage('finance')}
        />
        <KpiCard
          label="Inventory Gross Yield"
          value={`${comparisons.potentialMargin.toFixed(1)}%`}
          delta={`${comparisons.ordersMoM >= 0 ? '+' : ''}${comparisons.ordersMoM.toFixed(1)}% orders`}
          positive
          meta={`Retail stock: ${formatCurrency(comparisons.invRetail, currency, true)}`}
          onClick={() => setActivePage('inventory')}
        />
      </div>

      {/* Yearly Revenue Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Yearly Revenue Comparison (2025 vs 2026)
          </h2>
          <p className="mb-5 text-xs text-slate-500 dark:text-slate-400">
            Sample FY2025 baseline overlaid against FY2026 performance
          </p>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={history}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => formatCurrency(Number(v), currency)} />
                <Bar dataKey="prevYearRevenue" name="FY2025" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="revenue" name="FY2026" fill="var(--zyra-accent)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Sales Growth Rate (%)
          </h2>
          <p className="mb-5 text-xs text-slate-500 dark:text-slate-400">
            Year-over-year percentage revenue growth by month
          </p>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growthSeries}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} tickFormatter={(v) => `${v}%`} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => `${v}%`} />
                <Line type="monotone" dataKey="yoy" name="YoY Growth" stroke="var(--zyra-accent)" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Department & Inventory Summary Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="mb-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Department Headcount & Annual Payroll
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5">Department</th>
                  <th className="py-2.5 text-right">Employees</th>
                  <th className="py-2.5 text-right">Annual Payroll</th>
                  <th className="py-2.5 text-right">Avg Salary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {departmentStats.map((d) => (
                  <tr key={d.dept}>
                    <td className="py-2.5 font-medium text-slate-900 dark:text-slate-100">{d.dept}</td>
                    <td className="py-2.5 text-right font-mono text-xs tabular-nums">{d.headcount}</td>
                    <td className="py-2.5 text-right font-mono text-xs tabular-nums">{formatCurrency(d.payroll, currency)}</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {formatCurrency(Math.round(d.payroll / d.headcount), currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="mb-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Inventory Performance Snapshot
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5">SKU</th>
                  <th className="py-2.5">Product</th>
                  <th className="py-2.5 text-right">Units</th>
                  <th className="py-2.5 text-right">Unit Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.products.slice(0, 6).map((p) => {
                  const marginPct = p.unitPrice ? ((p.unitPrice - p.costPrice) / p.unitPrice) * 100 : 0;
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 font-mono text-xs text-slate-500">{p.sku}</td>
                      <td className="py-2.5 font-medium text-slate-900 dark:text-slate-100">{p.name}</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">{formatNumber(p.stock)}</td>
                      <td className="py-2.5 text-right font-mono text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                        {marginPct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
