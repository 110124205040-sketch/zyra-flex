import { useMemo, useState } from 'react';
import { Bell, CheckCheck, ExternalLink, MailOpen, Settings, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { AppNotification, NotificationCategory, NotificationPriority } from '../types/erp';
import { formatDateTime } from '../utils/format';
import { btnSecondaryClass, EmptyState, SegmentedTabs, StatusLabel } from '../components/ui/Primitives';

const CATEGORIES: ('All' | NotificationCategory)[] = [
  'All',
  'Inventory',
  'Finance',
  'HR',
  'Procurement',
  'Sales',
  'System',
];

const PRIORITIES: ('All' | NotificationPriority)[] = ['All', 'High', 'Medium', 'Low'];

export function NotificationsPage() {
  const {
    state,
    setActivePage,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    pushToast,
  } = useErp();

  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | NotificationCategory>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | NotificationPriority>('All');

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications],
  );

  const highCount = useMemo(
    () => state.notifications.filter((n) => !n.read && n.priority === 'High').length,
    [state.notifications],
  );

  const filtered = useMemo(() => {
    return state.notifications.filter((n) => {
      if (readFilter === 'unread' && n.read) return false;
      if (readFilter === 'read' && !n.read) return false;
      if (categoryFilter !== 'All' && n.category !== categoryFilter) return false;
      if (priorityFilter !== 'All' && n.priority !== priorityFilter) return false;
      return true;
    });
  }, [state.notifications, readFilter, categoryFilter, priorityFilter]);

  const handleOpenTarget = (notif: AppNotification) => {
    if (!notif.read) {
      markNotificationRead(notif.id, true);
    }
    setActivePage(notif.targetPage);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Notification Centre
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {unreadCount} unread alerts
            {highCount > 0 ? ` · ${highCount} high priority` : ''}
            {' · '}
            Click any notification to jump directly to its module.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActivePage('settings')}
            className={btnSecondaryClass}
          >
            <Settings className="h-3.5 w-3.5" />
            Preferences
          </button>
          <button
            type="button"
            onClick={markAllNotificationsRead}
            disabled={unreadCount === 0}
            className={btnSecondaryClass}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs
          value={readFilter}
          onChange={setReadFilter}
          options={[
            { value: 'all', label: 'All', count: state.notifications.length },
            { value: 'unread', label: 'Unread', count: unreadCount },
            { value: 'read', label: 'History / Read', count: state.notifications.length - unreadCount },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | NotificationCategory)}
            aria-label="Filter notifications by category"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'All' | NotificationPriority)}
            aria-label="Filter notifications by priority"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p === 'All' ? 'All Priorities' : `${p} Priority`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No notifications match these filters"
          description="You are caught up on alerts in this view. Adjust filters or check notification preferences."
          actionLabel="View All Notifications"
          onAction={() => {
            setReadFilter('all');
            setCategoryFilter('All');
            setPriorityFilter('All');
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filtered.map((notif) => (
              <div
                key={notif.id}
                className={`flex flex-col gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                  notif.read
                    ? 'bg-white dark:bg-[#111827]'
                    : 'bg-slate-50/90 dark:bg-slate-900/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleOpenTarget(notif)}
                  className="flex min-w-0 flex-1 items-start gap-3.5 text-left cursor-pointer"
                >
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      notif.read
                        ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                        : 'bg-accent-soft text-accent'
                    }`}
                  >
                    <Bell className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span
                        className={`text-sm ${
                          notif.read
                            ? 'font-medium text-slate-700 dark:text-slate-300'
                            : 'font-semibold text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {notif.title}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <StatusLabel status={notif.priority} />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {notif.message}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                      <span>{notif.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateTime(notif.timestamp)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 capitalize text-accent">
                        Open {notif.targetPage}
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5 sm:pl-4">
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(notif.id, !notif.read);
                      pushToast({
                        type: 'info',
                        title: notif.read ? 'Marked as unread' : 'Marked as read',
                      });
                    }}
                    title={notif.read ? 'Mark as unread' : 'Mark as read'}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <MailOpen className="h-3 w-3" />
                    {notif.read ? 'Unread' : 'Read'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNotification(notif.id)}
                    aria-label="Delete notification"
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
