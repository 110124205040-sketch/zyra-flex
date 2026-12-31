import { useEffect, useMemo, useState } from 'react';
import { Banknote, CalendarPlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { Employee, EmployeeStatus } from '../types/erp';
import { formatCurrency, formatDate, todayISO } from '../utils/format';
import {
  Avatar,
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  Drawer,
  inputClass,
  KpiCard,
  labelClass,
  Modal,
  SegmentedTabs,
  StatusLabel,
} from '../components/ui/Primitives';

const DEPARTMENTS: Employee['department'][] = [
  'Operations',
  'Finance',
  'Sales',
  'Supply Chain',
  'Engineering',
  'HR',
  'Executive',
];

export function HrPage() {
  const {
    state,
    addEmployee,
    updateEmployee,
    updateEmployeeStatus,
    deleteEmployee,
    addApprovalRequest,
    runPayroll,
    quickCreateTarget,
    setQuickCreateTarget,
  } = useErp();

  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | EmployeeStatus>('All');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);

  // Leave request modal inside profile drawer
  const [leaveOpenFor, setLeaveOpenFor] = useState<Employee | null>(null);
  const [leaveRange, setLeaveRange] = useState('Jan 12 – Jan 15, 2027');
  const [leaveNotes, setLeaveNotes] = useState('');

  // Create form
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState<Employee['department']>('Operations');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+1 (415) 555-0199');
  const [location, setLocation] = useState('San Francisco, CA');
  const [salary, setSalary] = useState(115000);
  const [manager, setManager] = useState('Elena Rostova');

  // Edit form
  const [eName, setEName] = useState('');
  const [eRole, setERole] = useState('');
  const [eDept, setEDept] = useState<Employee['department']>('Operations');
  const [eEmail, setEEmail] = useState('');
  const [ePhone, setEPhone] = useState('');
  const [eLocation, setELocation] = useState('');
  const [eSalary, setESalary] = useState(115000);
  const [eManager, setEManager] = useState('');

  useEffect(() => {
    if (quickCreateTarget === 'employee') {
      setCreateOpen(true);
      setQuickCreateTarget(null);
    }
  }, [quickCreateTarget, setQuickCreateTarget]);

  const currency = state.settings.currency;
  const dateFmt = state.settings.dateFormat;

  const summary = useMemo(() => {
    const annualPayroll = state.employees.reduce((s, e) => s + e.salary, 0);
    const biweekly = Math.round(annualPayroll / 26);
    const active = state.employees.filter((e) => e.status === 'Active' || e.status === 'Remote').length;
    const onLeave = state.employees.filter((e) => e.status === 'On Leave').length;
    return { annualPayroll, biweekly, active, onLeave };
  }, [state.employees]);

  const departments = useMemo(
    () => ['All', ...Array.from(new Set(state.employees.map((e) => e.department)))],
    [state.employees],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.employees.filter((emp) => {
      if (deptFilter !== 'All' && emp.department !== deptFilter) return false;
      if (statusFilter !== 'All' && emp.status !== statusFilter) return false;
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.location.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q)
      );
    });
  }, [state.employees, deptFilter, statusFilter, search]);

  const openEditModal = (emp: Employee) => {
    setEditing(emp);
    setEName(emp.name);
    setERole(emp.role);
    setEDept(emp.department);
    setEEmail(emp.email);
    setEPhone(emp.phone);
    setELocation(emp.location);
    setESalary(emp.salary);
    setEManager(emp.manager || 'Elena Rostova');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    addEmployee({
      name: name.trim(),
      role: role.trim(),
      department,
      email: email.trim(),
      phone: phone.trim() || '+1 (415) 555-0199',
      location: location.trim(),
      salary: Number(salary),
      startDate: todayISO(),
      status: 'Active',
      manager: manager.trim() || 'Elena Rostova',
    });
    setCreateOpen(false);
    setName('');
    setRole('');
    setEmail('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    updateEmployee(editing.id, {
      name: eName.trim(),
      role: eRole.trim(),
      department: eDept,
      email: eEmail.trim(),
      phone: ePhone.trim(),
      location: eLocation.trim(),
      salary: Number(eSalary),
      manager: eManager.trim() || undefined,
    });
    setEditing(null);
  };

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveOpenFor) return;
    addApprovalRequest({
      type: 'Leave Request',
      title: `Time off request — ${leaveOpenFor.name}`,
      requester: leaveOpenFor.name,
      department: leaveOpenFor.department,
      dateRange: leaveRange.trim(),
      priority: 'Medium',
      details: leaveNotes.trim() || `Scheduled leave requested for ${leaveRange.trim()}.`,
      targetPage: 'hr',
    });
    setLeaveOpenFor(null);
    setLeaveNotes('');
  };

  const liveSelected = selected ? state.employees.find((e) => e.id === selected.id) || null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Team & HR
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Directory, profiles, attendance tracking, leave requests, and payroll runs synced to Finance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={runPayroll} className={btnSecondaryClass}>
            <Banknote className="h-3.5 w-3.5" />
            Run Payroll ({formatCurrency(summary.biweekly, currency)})
          </button>
          <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryClass}>
            <Plus className="h-3.5 w-3.5" />
            Add Employee
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Headcount" value={String(state.employees.length)} meta={`${departments.length - 1} active departments`} />
        <KpiCard label="Available Today" value={String(summary.active)} meta="Active in-office and remote" />
        <KpiCard label="On Leave" value={String(summary.onLeave)} meta="Approved time off" />
        <KpiCard
          label="Annual Base Payroll"
          value={formatCurrency(summary.annualPayroll, currency, true)}
          meta={`Bi-weekly cycle: ${formatCurrency(summary.biweekly, currency)}`}
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs
          value={deptFilter}
          onChange={setDeptFilter}
          options={departments.map((d) => ({
            value: d,
            label: d,
            count: d === 'All' ? state.employees.length : state.employees.filter((e) => e.department === d).length,
          }))}
        />
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | EmployeeStatus)}
            aria-label="Filter employees by attendance status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Remote">Remote</option>
            <option value="On Leave">On Leave</option>
          </select>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, role, city..."
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {filtered.map((emp) => (
          <div
            key={emp.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(emp)}
                  className="cursor-pointer focus:outline-none"
                  aria-label={`View profile for ${emp.name}`}
                >
                  <Avatar name={emp.name} src={emp.avatarUrl} size="lg" />
                </button>
                <StatusLabel status={emp.status} />
              </div>
              <button
                type="button"
                onClick={() => setSelected(emp)}
                className="mt-3.5 block w-full text-left cursor-pointer"
              >
                <h3 className="font-display text-sm font-semibold text-slate-900 hover:text-accent dark:text-slate-100">
                  {emp.name}
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400">{emp.role}</div>
              </button>
              <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                <div>{emp.department} · {emp.location}</div>
                <div className="truncate">{emp.email}</div>
                <div>Started {formatDate(emp.startDate, dateFmt)}</div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <select
                value={emp.status}
                onChange={(e) => updateEmployeeStatus(emp.id, e.target.value as EmployeeStatus)}
                aria-label={`Update status for ${emp.name}`}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="Active">Active</option>
                <option value="Remote">Remote</option>
                <option value="On Leave">On Leave</option>
              </select>
              <div className="flex items-center gap-1.5">
                <span className="mr-1 font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(emp.salary, currency, true)}
                </span>
                <button
                  type="button"
                  onClick={() => openEditModal(emp)}
                  aria-label={`Edit ${emp.name}`}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-accent cursor-pointer dark:hover:bg-slate-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {emp.id !== 'EMP-001' ? (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(emp)}
                    aria-label={`Remove ${emp.name}`}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Employee Profile Drawer */}
      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected?.name || ''}
        subtitle={liveSelected ? `${liveSelected.id} · ${liveSelected.department}` : ''}
      >
        {liveSelected ? (
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
              <Avatar name={liveSelected.name} src={liveSelected.avatarUrl} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {liveSelected.role}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {liveSelected.location} · Reports to {liveSelected.manager || 'Executive Team'}
                </div>
                <div className="mt-1.5">
                  <StatusLabel status={liveSelected.status} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Work Email</div>
                <div className="mt-1 font-medium text-slate-900 break-all dark:text-slate-100">{liveSelected.email}</div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Phone</div>
                <div className="mt-1 font-mono text-slate-900 dark:text-slate-100">{liveSelected.phone}</div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Start Date</div>
                <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {formatDate(liveSelected.startDate, dateFmt)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Annual Base Salary</div>
                <div className="mt-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(liveSelected.salary, currency)}
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-900">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Attendance Snapshot</div>
              <div className="mt-2 grid grid-cols-3 gap-3 text-center">
                <div>
                  <div className="font-mono text-base font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">96%</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">On-Time (YTD)</div>
                </div>
                <div>
                  <div className="font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {liveSelected.status === 'On Leave' ? 'Away' : 'In'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Today</div>
                </div>
                <div>
                  <div className="font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100">12d</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">PTO Left</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => openEditModal(liveSelected)}
                className={btnSecondaryClass}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => setLeaveOpenFor(liveSelected)}
                className={btnPrimaryClass}
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Request Leave
              </button>
              {liveSelected.id !== 'EMP-001' ? (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(liveSelected)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* Add Employee Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Team Member"
        subtitle="Creates an employee profile included in upcoming payroll runs."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Full Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Hannah Brooks" className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Designation / Title</label>
              <input type="text" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Supply Planner" className={inputClass} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Department</label>
              <select value={department} onChange={(e) => setDepartment(e.target.value as Employee['department'])} className={inputClass}>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Annual Salary</label>
              <input type="number" min={20000} step={1000} value={salary} onChange={(e) => setSalary(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Work Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@zyraerp.com" className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Location</label>
              <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Manager</label>
              <input type="text" value={manager} onChange={(e) => setManager(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Add Employee</button>
          </div>
        </form>
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit ${editing?.name || 'Employee'}`}
        subtitle="Update role, department, contact details, or compensation."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Full Name</label>
              <input type="text" value={eName} onChange={(e) => setEName(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Designation / Title</label>
              <input type="text" value={eRole} onChange={(e) => setERole(e.target.value)} className={inputClass} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Department</label>
              <select value={eDept} onChange={(e) => setEDept(e.target.value as Employee['department'])} className={inputClass}>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Annual Salary</label>
              <input type="number" min={20000} step={1000} value={eSalary} onChange={(e) => setESalary(Number(e.target.value))} className={`${inputClass} font-mono`} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Work Email</label>
              <input type="email" value={eEmail} onChange={(e) => setEEmail(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input type="text" value={ePhone} onChange={(e) => setEPhone(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Location</label>
              <input type="text" value={eLocation} onChange={(e) => setELocation(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Manager</label>
              <input type="text" value={eManager} onChange={(e) => setEManager(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Profile</button>
          </div>
        </form>
      </Modal>

      {/* Submit Leave Request Modal */}
      <Modal
        open={Boolean(leaveOpenFor)}
        onClose={() => setLeaveOpenFor(null)}
        title={`Leave Request — ${leaveOpenFor?.name || ''}`}
        subtitle="Creates a pending approval item in the Approval Workflow queue."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitLeave} className="space-y-4">
          <div>
            <label className={labelClass}>Date Range</label>
            <input type="text" value={leaveRange} onChange={(e) => setLeaveRange(e.target.value)} className={inputClass} required />
          </div>
          <div>
            <label className={labelClass}>Notes / Coverage Plan</label>
            <textarea rows={3} value={leaveNotes} onChange={(e) => setLeaveNotes(e.target.value)} placeholder="Who is covering handoffs..." className={inputClass} />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setLeaveOpenFor(null)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Submit Request</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove employee?"
        message={`This will permanently remove ${deleteTarget?.name || ''} from the directory and future payroll cycles.`}
        confirmLabel="Remove Employee"
        onConfirm={() => {
          if (deleteTarget) {
            deleteEmployee(deleteTarget.id);
            if (selected?.id === deleteTarget.id) setSelected(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
