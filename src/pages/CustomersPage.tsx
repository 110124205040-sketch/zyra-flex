import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useErp } from '../store/ErpContext';
import type { Customer, CustomerSegment } from '../types/erp';
import { downloadCSV, formatCurrency, formatDate, todayISO } from '../utils/format';
import {
  Avatar,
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

export function CustomersPage() {
  const { state, addCustomer, updateCustomer, deleteCustomer, pushToast } = useErp();
  const [segment, setSegment] = useState<'All' | CustomerSegment>('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  // Create form
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [newSegment, setNewSegment] = useState<CustomerSegment>('Mid-Market');

  // Edit form
  const [eName, setEName] = useState('');
  const [eContact, setEContact] = useState('');
  const [eEmail, setEEmail] = useState('');
  const [ePhone, setEPhone] = useState('');
  const [eCity, setECity] = useState('');
  const [eCountry, setECountry] = useState('USA');
  const [eSegment, setESegment] = useState<CustomerSegment>('Mid-Market');
  const [eStatus, setEStatus] = useState<Customer['status']>('Active');

  const currency = state.settings.currency;
  const dateFmt = state.settings.dateFormat;

  const summary = useMemo(() => {
    const totalLtv = state.customers.reduce((s, c) => s + c.totalSpent, 0);
    const totalOpen = state.customers.reduce((s, c) => s + c.openBalance, 0);
    const enterprise = state.customers.filter((c) => c.segment === 'Enterprise').length;
    const atRisk = state.customers.filter((c) => c.status === 'At Risk').length;
    return { totalLtv, totalOpen, enterprise, atRisk };
  }, [state.customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.customers.filter((c) => {
      if (segment !== 'All' && c.segment !== segment) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [state.customers, segment, search]);

  const openEdit = (c: Customer) => {
    setEditing(c);
    setEName(c.name);
    setEContact(c.contactName);
    setEEmail(c.email);
    setEPhone(c.phone);
    setECity(c.city);
    setECountry(c.country);
    setESegment(c.segment);
    setEStatus(c.status);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    addCustomer({
      name: name.trim(),
      contactName: contactName.trim(),
      email: email.trim(),
      phone: phone.trim() || '+1 (555) 010-2200',
      company: name.trim(),
      segment: newSegment,
      city: city.trim() || 'San Francisco',
      country: 'USA',
      totalSpent: 0,
      openBalance: 0,
      ordersCount: 0,
      joinedDate: todayISO(),
      lastOrderDate: '',
      status: 'Active',
    });
    setCreateOpen(false);
    setName('');
    setContactName('');
    setEmail('');
    setPhone('');
    setCity('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    updateCustomer(editing.id, {
      name: eName.trim(),
      company: eName.trim(),
      contactName: eContact.trim(),
      email: eEmail.trim(),
      phone: ePhone.trim(),
      city: eCity.trim(),
      country: eCountry.trim(),
      segment: eSegment,
      status: eStatus,
    });
    setEditing(null);
  };

  const handleExport = () => {
    downloadCSV(
      'zyra-customers.csv',
      ['ID', 'Account', 'Contact', 'Email', 'Segment', 'City', 'Orders', 'Lifetime Value', 'Open Balance', 'Status'],
      filtered.map((c) => [c.id, c.name, c.contactName, c.email, c.segment, c.city, c.ordersCount, c.totalSpent, c.openBalance, c.status]),
    );
    pushToast({ type: 'success', title: 'Exported customer accounts CSV' });
  };

  const liveSelected = selected ? state.customers.find((c) => c.id === selected.id) || null : null;
  const linkedOrders = liveSelected ? state.orders.filter((o) => o.customerId === liveSelected.id) : [];
  const linkedInvoices = liveSelected ? state.invoices.filter((i) => i.customerId === liveSelected.id) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Customers
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Account relationships, lifetime revenue contribution, editable profiles, and linked purchase history.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={handleExport} className={btnSecondaryClass}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimaryClass}>
            <Plus className="h-3.5 w-3.5" />
            Add Customer
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Accounts" value={String(state.customers.length)} meta={`${summary.enterprise} enterprise accounts`} />
        <KpiCard label="Cumulative Lifetime Value" value={formatCurrency(summary.totalLtv, currency)} meta="Historical invoiced revenue" />
        <KpiCard label="Total Open Balances" value={formatCurrency(summary.totalOpen, currency)} meta="Awaiting settlement" />
        <KpiCard label="Accounts At Risk" value={String(summary.atRisk)} meta="Overdue or stalled activity" positive={summary.atRisk === 0} />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'All', label: 'All Segments', count: state.customers.length },
            { value: 'Enterprise', label: 'Enterprise', count: state.customers.filter((c) => c.segment === 'Enterprise').length },
            { value: 'Mid-Market', label: 'Mid-Market', count: state.customers.filter((c) => c.segment === 'Mid-Market').length },
            { value: 'Growth', label: 'Growth', count: state.customers.filter((c) => c.segment === 'Growth').length },
          ]}
        />
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, contact, city..."
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No customers found"
          description="Try another segment filter or add a new customer account."
          actionLabel="Add Customer"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <th className="px-5 py-3">Account</th>
                  <th className="px-4 py-3">Segment</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3 text-right">Orders</th>
                  <th className="px-4 py-3 text-right">Lifetime Value</th>
                  <th className="px-4 py-3 text-right">Open Balance</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelected(c)}
                    className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name} size="sm" />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{c.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {c.contactName} · {c.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">{c.segment}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {c.city}, {c.country}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {c.ordersCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(c.totalSpent, currency)}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums ${
                        c.openBalance > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {formatCurrency(c.openBalance, currency)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusLabel status={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Customer Detail Drawer */}
      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected?.name || ''}
        subtitle={
          liveSelected
            ? `${liveSelected.id} · ${liveSelected.segment} · Since ${formatDate(liveSelected.joinedDate, dateFmt)}`
            : ''
        }
      >
        {liveSelected ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-5 text-xs dark:border-slate-800">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Primary Contact</div>
                <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">{liveSelected.contactName}</div>
                <div className="text-slate-500 dark:text-slate-400">{liveSelected.email}</div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Location & Phone</div>
                <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">{liveSelected.city}, {liveSelected.country}</div>
                <div className="font-mono text-slate-500 dark:text-slate-400">{liveSelected.phone}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-lg bg-slate-50 p-3.5 dark:bg-slate-900">
                <div className="text-xs text-slate-500 dark:text-slate-400">Lifetime Value</div>
                <div className="mt-1 font-display text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(liveSelected.totalSpent, currency)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3.5 dark:bg-slate-900">
                <div className="text-xs text-slate-500 dark:text-slate-400">Open Balance</div>
                <div className="mt-1 font-display text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(liveSelected.openBalance, currency)}
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Linked Invoices ({linkedInvoices.length})
              </h3>
              {linkedInvoices.length === 0 ? (
                <p className="text-xs text-slate-500">No invoices issued yet for this account.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {linkedInvoices.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div>
                        <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{inv.id}</span>
                        <span className="ml-2 text-slate-500 dark:text-slate-400">{formatDate(inv.issueDate, dateFmt)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusLabel status={inv.status} />
                        <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(inv.total, currency)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Linked Orders ({linkedOrders.length})
              </h3>
              {linkedOrders.length === 0 ? (
                <p className="text-xs text-slate-500">No orders recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {linkedOrders.map((ord) => (
                    <div key={ord.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div>
                        <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{ord.id}</span>
                        <span className="ml-2 text-slate-500 dark:text-slate-400">{formatDate(ord.date, dateFmt)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusLabel status={ord.status} />
                        <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(ord.total, currency)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => openEdit(liveSelected)}
                className={btnSecondaryClass}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Customer
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(liveSelected)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Customer
              </button>
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* Add Customer Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Customer Account"
        subtitle="Create a B2B account available in Sales Orders and Invoices."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Company Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Cascade Robotics" className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Segment</label>
              <select value={newSegment} onChange={(e) => setNewSegment(e.target.value as CustomerSegment)} className={inputClass}>
                <option value="Enterprise">Enterprise</option>
                <option value="Mid-Market">Mid-Market</option>
                <option value="Growth">Growth</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Primary Contact</label>
              <input type="text" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Samira Khan" className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Billing Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ap@company.com" className={inputClass} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Phone</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (415) 555-0144" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>City</label>
              <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Seattle" className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Customer</button>
          </div>
        </form>
      </Modal>

      {/* Edit Customer Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit ${editing?.name || 'Customer'}`}
        subtitle="Update billing contact, segment tier, or account health status."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Company Name</label>
              <input type="text" value={eName} onChange={(e) => setEName(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Primary Contact</label>
              <input type="text" value={eContact} onChange={(e) => setEContact(e.target.value)} className={inputClass} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Billing Email</label>
              <input type="email" value={eEmail} onChange={(e) => setEEmail(e.target.value)} className={inputClass} required />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input type="text" value={ePhone} onChange={(e) => setEPhone(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>City</label>
              <input type="text" value={eCity} onChange={(e) => setECity(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Country</label>
              <input type="text" value={eCountry} onChange={(e) => setECountry(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Segment</label>
              <select value={eSegment} onChange={(e) => setESegment(e.target.value as CustomerSegment)} className={inputClass}>
                <option value="Enterprise">Enterprise</option>
                <option value="Mid-Market">Mid-Market</option>
                <option value="Growth">Growth</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select value={eStatus} onChange={(e) => setEStatus(e.target.value as Customer['status'])} className={inputClass}>
                <option value="Active">Active</option>
                <option value="At Risk">At Risk</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" className={btnPrimaryClass}>Save Changes</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete customer account?"
        message={`Remove ${deleteTarget?.name || ''} from your customer directory? Existing historical invoices will remain in the ledger.`}
        confirmLabel="Delete Customer"
        onConfirm={() => {
          if (deleteTarget) {
            deleteCustomer(deleteTarget.id);
            if (selected?.id === deleteTarget.id) setSelected(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
