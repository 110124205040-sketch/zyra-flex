import { useMemo, useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { CalendarCategory, CalendarEvent } from '../types/erp';
import { formatDate } from '../utils/format';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  inputClass,
  labelClass,
  Modal,
  SegmentedTabs,
} from '../components/ui/Primitives';

const CATEGORY_COLORS: Record<CalendarCategory, string> = {
  Leave: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/50',
  Meeting: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/50',
  Payment: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/50',
  Purchase: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/50',
  Event: 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage() {
  const { state, addCalendarEvent, updateCalendarEvent, deleteCalendarEvent, setActivePage } = useErp();
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [cursor, setCursor] = useState(() => new Date(2026, 11, 30)); // Dec 30, 2026 aligned with seed dataset
  const [categoryFilter, setCategoryFilter] = useState<'All' | CalendarCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2026-12-30');
  const [time, setTime] = useState('10:00');
  const [category, setCategory] = useState<CalendarCategory>('Meeting');
  const [description, setDescription] = useState('');
  const [reminder, setReminder] = useState(true);

  const filteredEvents = useMemo(
    () => state.calendarEvents.filter((e) => categoryFilter === 'All' || e.category === categoryFilter),
    [state.calendarEvents, categoryFilter],
  );

  const monthCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { iso: string; day: number; inMonth: boolean }[] = [];

    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDay - 1; i >= 0; i -= 1) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ iso: d.toISOString().slice(0, 10), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(year, month, day);
      cells.push({ iso: d.toISOString().slice(0, 10), day, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const d = new Date(year, month + 1, cells.length - firstDay - daysInMonth + 1);
      cells.push({ iso: d.toISOString().slice(0, 10), day: d.getDate(), inMonth: false });
    }
    return cells;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = new Date(cursor);
    start.setDate(cursor.getDate() - cursor.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return { iso: d.toISOString().slice(0, 10), label: WEEKDAYS[i], day: d.getDate() };
    });
  }, [cursor]);

  const cursorISO = cursor.toISOString().slice(0, 10);

  const stepPeriod = (dir: -1 | 1) => {
    setCursor((prev) => {
      const next = new Date(prev);
      if (view === 'month') next.setMonth(prev.getMonth() + dir);
      else if (view === 'week') next.setDate(prev.getDate() + dir * 7);
      else next.setDate(prev.getDate() + dir);
      return next;
    });
  };

  const openNewEvent = (defaultDate?: string) => {
    setEditing(null);
    setTitle('');
    setDate(defaultDate || cursorISO);
    setTime('10:00');
    setCategory('Meeting');
    setDescription('');
    setReminder(true);
    setModalOpen(true);
  };

  const openEditEvent = (evt: CalendarEvent) => {
    setEditing(evt);
    setTitle(evt.title);
    setDate(evt.date);
    setTime(evt.time || '');
    setCategory(evt.category);
    setDescription(evt.description || '');
    setReminder(Boolean(evt.reminder));
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      updateCalendarEvent(editing.id, {
        title: title.trim(),
        date,
        time: time || undefined,
        category,
        description: description.trim() || undefined,
        reminder,
      });
    } else {
      addCalendarEvent({
        title: title.trim(),
        date,
        time: time || undefined,
        category,
        description: description.trim() || undefined,
        reminder,
      });
    }
    setModalOpen(false);
  };

  const headerLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    ...(view === 'day' ? { day: 'numeric' } : {}),
  }).format(cursor);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Smart Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track employee leave, meetings, payment deadlines, purchase deliveries, and reminders.
          </p>
        </div>
        <button type="button" onClick={() => openNewEvent()} className={btnPrimaryClass}>
          <Plus className="h-3.5 w-3.5" />
          Add Event
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => stepPeriod(-1)} aria-label="Previous period" className={btnSecondaryClass}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-[160px] text-center font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {headerLabel}
          </div>
          <button type="button" onClick={() => stepPeriod(1)} aria-label="Next period" className={btnSecondaryClass}>
            <ChevronRight className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setCursor(new Date(2026, 11, 30))} className={btnSecondaryClass}>
            Today
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | CalendarCategory)}
            aria-label="Filter event category"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="All">All Categories</option>
            <option value="Meeting">Meetings</option>
            <option value="Leave">Employee Leave</option>
            <option value="Payment">Payment Deadlines</option>
            <option value="Purchase">Purchase Deadlines</option>
            <option value="Event">Business Events</option>
          </select>

          <SegmentedTabs
            value={view}
            onChange={setView}
            options={[
              { value: 'month', label: 'Month' },
              { value: 'week', label: 'Week' },
              { value: 'day', label: 'Day' },
            ]}
          />
        </div>
      </div>

      {/* Category legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
        {(['Meeting', 'Leave', 'Payment', 'Purchase', 'Event'] as CalendarCategory[]).map((cat) => (
          <span key={cat} className="inline-flex items-center gap-1.5">
            <span className={`inline-block h-2.5 w-2.5 rounded-xs border ${CATEGORY_COLORS[cat]}`} />
            {cat}
          </span>
        ))}
      </div>

      {/* Views */}
      {view === 'month' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70 text-center text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-2.5">{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800/80">
            {monthCells.map((cell) => {
              const evts = filteredEvents.filter(
                (e) => e.date === cell.iso || (e.endDate && cell.iso >= e.date && cell.iso <= e.endDate),
              );
              const isToday = cell.iso === '2026-12-30';
              return (
                <div
                  key={cell.iso}
                  onClick={() => openNewEvent(cell.iso)}
                  className={`min-h-[96px] p-1.5 transition-colors hover:bg-slate-50/70 cursor-pointer sm:p-2 dark:hover:bg-slate-800/30 ${
                    cell.inMonth ? '' : 'opacity-40'
                  }`}
                >
                  <div
                    className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs tabular-nums ${
                      isToday ? 'bg-accent font-semibold text-white' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cell.day}
                  </div>
                  <div className="space-y-1">
                    {evts.slice(0, 3).map((evt) => (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditEvent(evt);
                        }}
                        className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[10.5px] font-medium cursor-pointer ${CATEGORY_COLORS[evt.category]}`}
                      >
                        {evt.time ? `${evt.time} ` : ''}
                        {evt.title}
                      </button>
                    ))}
                    {evts.length > 3 ? (
                      <div className="px-1 text-[10px] text-slate-400">+{evts.length - 3} more</div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {view === 'week' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDays.map((wd) => {
            const evts = filteredEvents.filter(
              (e) => e.date === wd.iso || (e.endDate && wd.iso >= e.date && wd.iso <= e.endDate),
            );
            return (
              <div
                key={wd.iso}
                className="flex min-h-[200px] flex-col rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]"
              >
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2 text-xs dark:border-slate-800">
                  <span className="font-medium text-slate-500">{wd.label}</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{wd.day}</span>
                </div>
                <div className="space-y-2">
                  {evts.map((evt) => (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => openEditEvent(evt)}
                      className={`w-full rounded-lg border p-2 text-left text-[11px] cursor-pointer ${CATEGORY_COLORS[evt.category]}`}
                    >
                      <div className="font-semibold">{evt.title}</div>
                      {evt.time ? <div className="font-mono opacity-80">{evt.time}</div> : null}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => openNewEvent(wd.iso)}
                    className="w-full rounded-lg border border-dashed border-slate-200 py-1.5 text-[11px] text-slate-400 hover:border-[var(--zyra-accent)] hover:text-accent cursor-pointer dark:border-slate-700"
                  >
                    + Add
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {view === 'day' ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="mb-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Schedule for {formatDate(cursorISO, state.settings.dateFormat)}
          </h2>
          {filteredEvents.filter((e) => e.date === cursorISO || (e.endDate && cursorISO >= e.date && cursorISO <= e.endDate)).length === 0 ? (
            <p className="text-xs text-slate-500">No events scheduled for this day. Click Add Event to create one.</p>
          ) : (
            <div className="space-y-3">
              {filteredEvents
                .filter((e) => e.date === cursorISO || (e.endDate && cursorISO >= e.date && cursorISO <= e.endDate))
                .map((evt) => (
                  <div
                    key={evt.id}
                    onClick={() => openEditEvent(evt)}
                    className={`flex items-start justify-between gap-4 rounded-xl border p-4 cursor-pointer ${CATEGORY_COLORS[evt.category]}`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{evt.title}</div>
                      <div className="mt-0.5 text-xs opacity-85">
                        {evt.category} {evt.time ? `· ${evt.time}` : '· All day'}
                      </div>
                      {evt.description ? <p className="mt-1.5 text-xs">{evt.description}</p> : null}
                    </div>
                    {evt.reminder ? <Bell className="h-4 w-4 shrink-0" /> : null}
                  </div>
                ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Calendar Event' : 'Add Calendar Event'}
        subtitle="Changes are saved locally and visible across dashboard schedule widgets."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelClass}>Event Title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Vendor Contract Review" className={inputClass} required />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Time</label>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as CalendarCategory)} className={inputClass}>
                <option value="Meeting">Meeting</option>
                <option value="Leave">Leave</option>
                <option value="Payment">Payment</option>
                <option value="Purchase">Purchase</option>
                <option value="Event">Event</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional agenda or notes..." className={inputClass} />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer dark:text-slate-300">
            <input type="checkbox" checked={reminder} onChange={(e) => setReminder(e.target.checked)} className="h-4 w-4 rounded" />
            Enable event reminder
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              {editing ? (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteId(editing.id);
                    setModalOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              ) : null}
              {editing?.targetPage ? (
                <button
                  type="button"
                  onClick={() => {
                    setActivePage(editing.targetPage!);
                    setModalOpen(false);
                  }}
                  className="text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  Open module →
                </button>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryClass}>Cancel</button>
              <button type="submit" className={btnPrimaryClass}>{editing ? 'Save Changes' : 'Add Event'}</button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete calendar event?"
        message="This event will be removed from the Smart Calendar and Dashboard widget."
        onConfirm={() => {
          if (deleteId) deleteCalendarEvent(deleteId);
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
