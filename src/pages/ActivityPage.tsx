import { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { AuditCategory } from '../types/erp';
import { downloadCSV, formatDateTime } from '../utils/format';
import { btnSecondaryClass, ConfirmDialog, EmptyState, inputClass } from '../components/ui/Primitives';

export function ActivityPage() {
  const { state, clearAuditLog, pushToast } = useErp();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | AuditCategory>('All');
  const [confirmClear, setConfirmClear] = useState(false);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(state.auditLog.map((e) => e.category)))] as ('All' | AuditCategory)[],
    [state.auditLog],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.auditLog.filter((entry) => {
      if (categoryFilter !== 'All' && entry.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.user.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        (entry.recordId || '').toLowerCase().includes(q) ||
        (entry.details || '').toLowerCase().includes(q)
      );
    });
  }, [state.auditLog, categoryFilter, search]);

  const handleExport = () => {
    downloadCSV(
      'zyra-audit-log.csv',
      ['ID', 'Timestamp', 'Category', 'Action', 'User', 'Demo Role', 'Record ID', 'Details'],
      filtered.map((e) => [e.id, e.timestamp, e.category, e.action, e.user, e.role, e.recordId || '', e.details || '']),
    );
    pushToast({ type: 'success', title: 'Exported audit history CSV' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Activity History & Audit Log
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Chronological log of add, edit, delete, approval, and configuration actions stored in browser local storage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExport} className={btnSecondaryClass}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button type="button" onClick={() => setConfirmClear(true)} className={btnSecondaryClass}>
            <Trash2 className="h-3.5 w-3.5" />
            Clear Log
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, user, record ID..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | AuditCategory)}
          aria-label="Filter by category"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All Categories' : cat}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No activity records found"
          description="Perform an action such as creating an order, editing a product, or approving a request to record it here."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-[#111827] dark:divide-slate-800/80">
          {filtered.map((entry) => (
            <div key={entry.id} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-medium text-accent">{entry.category}</span>
                  {entry.recordId ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300">{entry.recordId}</span>
                    </>
                  ) : null}
                  <span aria-hidden="true">·</span>
                  <span>{entry.user} ({entry.role})</span>
                </div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{entry.action}</div>
                {entry.details ? <div className="text-xs text-slate-500 dark:text-slate-400">{entry.details}</div> : null}
              </div>
              <div className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                {formatDateTime(entry.timestamp)}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear activity history?"
        message="This permanently removes all audit entries stored in your browser session."
        confirmLabel="Clear Log"
        onConfirm={clearAuditLog}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
