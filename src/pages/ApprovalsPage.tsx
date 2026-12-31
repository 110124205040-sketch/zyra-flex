import { useMemo, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { ApprovalRequest, ApprovalStatus, ApprovalType, NotificationPriority } from '../types/erp';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  Drawer,
  EmptyState,
  inputClass,
  KpiCard,
  labelClass,
  Modal,
  SegmentedTabs,
  StatusLabel,
} from '../components/ui/Primitives';

export function ApprovalsPage() {
  const { state, activePermissions, addApprovalRequest, decideApproval, deleteApproval, setActivePage } = useErp();
  const [statusFilter, setStatusFilter] = useState<'Pending' | 'Approved' | 'Rejected' | 'All'>('Pending');
  const [typeFilter, setTypeFilter] = useState<'All' | ApprovalType>('All');
  const [selected, setSelected] = useState<ApprovalRequest | null>(null);
  const [decisionComment, setDecisionComment] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Create form
  const [reqType, setReqType] = useState<ApprovalType>('Leave Request');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState(0);
  const [dateRange, setDateRange] = useState('Jan 12 – Jan 15, 2027');
  const [priority, setPriority] = useState<NotificationPriority>('Medium');
  const [details, setDetails] = useState('');

  const currency = state.settings.currency;

  const filtered = useMemo(
    () =>
      state.approvals.filter((a) => {
        if (statusFilter !== 'All' && a.status !== statusFilter) return false;
        if (typeFilter !== 'All' && a.type !== typeFilter) return false;
        return true;
      }),
    [state.approvals, statusFilter, typeFilter],
  );

  const counts = useMemo(
    () => ({
      pending: state.approvals.filter((a) => a.status === 'Pending').length,
      approved: state.approvals.filter((a) => a.status === 'Approved').length,
      rejected: state.approvals.filter((a) => a.status === 'Rejected').length,
    }),
    [state.approvals],
  );

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    addApprovalRequest({
      type: reqType,
      title: title.trim(),
      requester: state.settings.activeUserName,
      department: 'Operations',
      amount: reqType === 'Leave Request' ? undefined : Number(amount) || undefined,
      dateRange: reqType === 'Leave Request' ? dateRange : undefined,
      priority,
      details: details.trim(),
      targetPage: reqType === 'Leave Request' ? 'hr' : reqType === 'Purchase Request' ? 'procurement' : 'finance',
    });
    setCreateOpen(false);
    setTitle('');
    setDetails('');
    setAmount(0);
  };

  const liveSelected = selected ? state.approvals.find((a) => a.id === selected.id) || null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Approval Workflow
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review leave requests, purchase orders, payments, and expense claims. Active demo role:{' '}
            <strong className="text-slate-800 dark:text-slate-200">{state.settings.activeRole}</strong>
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryClass}>
          <Plus className="h-3.5 w-3.5" />
          New Request
        </button>
      </div>

      {!activePermissions.canApprove ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          Your current demo role ({state.settings.activeRole}) can submit and view requests, while approve/reject actions
          are restricted in Settings &gt; Demo Role Permissions. (Frontend demo permissions only — not production security.)
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Pending Approvals" value={String(counts.pending)} meta="Awaiting reviewer decision" positive={counts.pending === 0} />
        <KpiCard label="Approved Requests" value={String(counts.approved)} meta="Completed sign-offs" />
        <KpiCard label="Rejected Requests" value={String(counts.rejected)} meta="Returned with feedback" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs<'Pending' | 'Approved' | 'Rejected' | 'All'>
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'Pending', label: 'Pending', count: counts.pending },
            { value: 'Approved', label: 'Approved', count: counts.approved },
            { value: 'Rejected', label: 'Rejected', count: counts.rejected },
            { value: 'All', label: 'All', count: state.approvals.length },
          ]}
        />

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'All' | ApprovalType)}
          aria-label="Filter by request type"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="All">All Request Types</option>
          <option value="Leave Request">Leave Requests</option>
          <option value="Purchase Request">Purchase Requests</option>
          <option value="Payment Approval">Payment Approvals</option>
          <option value="Expense Claim">Expense Claims</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No requests in this queue"
          description="Submit a new approval request or switch filters to review completed history."
          actionLabel="New Request"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => (
            <div
              key={req.id}
              onClick={() => {
                setSelected(req);
                setDecisionComment('');
              }}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[var(--zyra-accent)]/60 cursor-pointer sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111827]"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{req.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{req.type}</span>
                  <span aria-hidden="true">·</span>
                  <StatusLabel status={req.priority} />
                  <span aria-hidden="true">·</span>
                  <span>Submitted {formatDate(req.submittedDate, state.settings.dateFormat)}</span>
                </div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">{req.title}</h3>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {req.requester} ({req.department})
                  {req.dateRange ? ` · ${req.dateRange}` : ''}
                  {typeof req.amount === 'number' ? ` · ${formatCurrency(req.amount, currency)}` : ''}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <StatusLabel status={req.status} />
                {req.status === 'Pending' && activePermissions.canApprove ? (
                  <>
                    <button
                      type="button"
                      onClick={() => decideApproval(req.id, 'Approved', 'Approved via quick queue')}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(req);
                        setDecisionComment('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail & Decision Drawer */}
      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected?.title || ''}
        subtitle={liveSelected ? `${liveSelected.id} · ${liveSelected.type}` : ''}
      >
        {liveSelected ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4 text-xs dark:border-slate-800">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Requester</div>
                <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {liveSelected.requester} ({liveSelected.department})
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Current Status</div>
                <div className="mt-1"><StatusLabel status={liveSelected.status} /></div>
              </div>
              {typeof liveSelected.amount === 'number' ? (
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Amount</div>
                  <div className="mt-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(liveSelected.amount, currency)}
                  </div>
                </div>
              ) : null}
              {liveSelected.dateRange ? (
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Dates</div>
                  <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">{liveSelected.dateRange}</div>
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Request Details</div>
              <p className="rounded-lg bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                {liveSelected.details}
              </p>
              <button
                type="button"
                onClick={() => {
                  setActivePage(liveSelected.targetPage);
                  setSelected(null);
                }}
                className="text-xs font-medium text-accent hover:underline cursor-pointer"
              >
                Open related module →
              </button>
            </div>

            {liveSelected.status === 'Pending' && activePermissions.canApprove ? (
              <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <label className={labelClass}>Comment / Rejection Reason</label>
                <textarea
                  rows={2}
                  value={decisionComment}
                  onChange={(e) => setDecisionComment(e.target.value)}
                  placeholder="Optional note for approval, or reason for rejection..."
                  className={inputClass}
                />
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => decideApproval(liveSelected.id, 'Approved', decisionComment)}
                    className={btnPrimaryClass}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve Request
                  </button>
                  <button
                    type="button"
                    onClick={() => decideApproval(liveSelected.id, 'Rejected', decisionComment || 'Rejected by reviewer')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ) : null}

            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Approval History</div>
              <div className="space-y-3">
                {liveSelected.history.map((h) => (
                  <div key={h.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900 dark:text-slate-100">{h.action}</span>
                      <span className="text-slate-400 tabular-nums">{formatDateTime(h.timestamp)}</span>
                    </div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {h.by} · {h.role}
                    </div>
                    {h.comment ? (
                      <div className="mt-1.5 text-slate-600 italic dark:text-slate-300">“{h.comment}”</div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteId(liveSelected.id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:underline cursor-pointer dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete request
              </button>
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* New Request Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Submit Approval Request"
        subtitle="Route a leave, purchase, payment, or expense claim into the approval queue."
      >
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Request Type</label>
              <select value={reqType} onChange={(e) => setReqType(e.target.value as ApprovalType)} className={inputClass}>
                <option value="Leave Request">Leave Request</option>
                <option value="Purchase Request">Purchase Request</option>
                <option value="Payment Approval">Payment Approval</option>
                <option value="Expense Claim">Expense Claim</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as NotificationPriority)} className={inputClass}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Q1 Software Renewal" className={inputClass} required />
          </div>
          {reqType === 'Leave Request' ? (
            <div>
              <label className={labelClass}>Date Range</label>
              <input type="text" value={dateRange} onChange={(e) => setDateRange(e.target.value)} className={inputClass} required />
            </div>
          ) : (
            <div>
              <label className={labelClass}>Amount ({currency})</label>
              <input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
          )}
          <div>
            <label className={labelClass}>Justification / Details</label>
            <textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Provide supporting details for reviewers..." className={inputClass} required />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Submit Request</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete approval request?"
        message="This removes the request and its approval history from the current workspace."
        onConfirm={() => {
          if (deleteId) {
            deleteApproval(deleteId);
            setSelected(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
