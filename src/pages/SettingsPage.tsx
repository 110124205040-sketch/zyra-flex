import { useState } from 'react';
import { Download, Moon, RotateCcw, Shield, Sun } from 'lucide-react';
import { ACCENT_PRESETS } from '../data/dashboardTemplates';
import { useErp } from '../store/ErpContext';
import type {
  AccentColorId,
  CompanySettings,
  DateFormatOption,
  LanguageOption,
  PageId,
  UserRole,
} from '../types/erp';
import { downloadJSON } from '../utils/format';
import { btnPrimaryClass, btnSecondaryClass, ConfirmDialog, inputClass, labelClass } from '../components/ui/Primitives';

const ROLES: UserRole[] = [
  'Admin',
  'HR Manager',
  'Sales Manager',
  'Inventory Manager',
  'Finance Manager',
  'Employee',
];

const MANAGED_PAGES: { id: PageId; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'orders', label: 'Sales Orders' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'procurement', label: 'Procurement' },
  { id: 'customers', label: 'Customers' },
  { id: 'finance', label: 'Finance' },
  { id: 'hr', label: 'Team & HR' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'reports', label: 'Reports' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'activity', label: 'Audit Log' },
  { id: 'assistant', label: 'AI Assistant' },
  { id: 'settings', label: 'Settings' },
];

export function SettingsPage() {
  const {
    state,
    updateSettings,
    updateRolePermissions,
    switchDemoRole,
    resetDemoData,
    pushToast,
  } = useErp();

  const [form, setForm] = useState<CompanySettings>(state.settings);
  const [selectedRole, setSelectedRole] = useState<UserRole>(state.settings.activeRole);
  const [confirmReset, setConfirmReset] = useState(false);

  const editedPerms = state.rolePermissions[selectedRole];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  const handleBackup = () => {
    downloadJSON(`zyra-flex-erp-backup-${new Date().toISOString().slice(0, 10)}.json`, state);
    pushToast({ type: 'success', title: 'Workspace JSON backup downloaded' });
  };

  const togglePageAccess = (pageId: PageId) => {
    if (selectedRole === 'Admin') return;
    updateRolePermissions(selectedRole, {
      ...editedPerms,
      pages: {
        ...editedPerms.pages,
        [pageId]: !editedPerms.pages[pageId],
      },
    });
  };

  const toggleActionPerm = (key: 'canCreate' | 'canEdit' | 'canDelete' | 'canApprove' | 'canExport') => {
    if (selectedRole === 'Admin') return;
    updateRolePermissions(selectedRole, {
      ...editedPerms,
      [key]: !editedPerms[key],
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Settings & Personalization
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Appearance, custom accent themes, profile, localization, notification alerts, and demo role access controls.
        </p>
      </div>

      {/* Appearance & Personalization */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Appearance</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Switch theme polarity, customize your accent color, and configure sidebar layout.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => {
                setForm((p) => ({ ...p, theme: 'light' }));
                updateSettings({ theme: 'light' });
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                state.settings.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => {
                setForm((p) => ({ ...p, theme: 'dark' }));
                updateSettings({ theme: 'dark' });
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                state.settings.theme === 'dark'
                  ? 'bg-slate-800 text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="mb-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">Accent Color</div>
          <div className="flex flex-wrap gap-2.5">
            {(Object.keys(ACCENT_PRESETS) as AccentColorId[]).map((key) => {
              const preset = ACCENT_PRESETS[key];
              const active = state.settings.accentColor === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setForm((p) => ({ ...p, accentColor: key }));
                    updateSettings({ accentColor: key });
                  }}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--zyra-accent)] bg-accent-soft text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Compact Sidebar by Default</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Collapse the desktop navigation rail to icons for wider data tables.
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer dark:text-slate-300">
            <input
              type="checkbox"
              checked={state.settings.sidebarCollapsed}
              onChange={(e) => {
                setForm((p) => ({ ...p, sidebarCollapsed: e.target.checked }));
                updateSettings({ sidebarCollapsed: e.target.checked });
              }}
              className="h-4 w-4 rounded border-slate-300 accent-[var(--zyra-accent)]"
            />
            <span>{state.settings.sidebarCollapsed ? 'Collapsed' : 'Expanded'}</span>
          </label>
        </div>
      </div>

      {/* Organization, Profile & Localization Form */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Profile & Organization
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Active operator profile, legal entity info, date format, language preference, and numbering prefixes.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Active User Name</label>
            <input
              type="text"
              value={form.activeUserName}
              onChange={(e) => setForm((p) => ({ ...p, activeUserName: e.target.value }))}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass}>Title / Position</label>
            <input
              type="text"
              value={form.activeUserTitle}
              onChange={(e) => setForm((p) => ({ ...p, activeUserTitle: e.target.value }))}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass}>Company Display Name</label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm((p) => ({ ...p, companyName: e.target.value }))}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass}>Legal Entity Name</label>
            <input
              type="text"
              value={form.legalName}
              onChange={(e) => setForm((p) => ({ ...p, legalName: e.target.value }))}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass}>Tax ID / EIN</label>
            <input
              type="text"
              value={form.taxId}
              onChange={(e) => setForm((p) => ({ ...p, taxId: e.target.value }))}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label className={labelClass}>Finance Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Headquarters Address</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3 dark:border-slate-800">
          <div>
            <label className={labelClass}>Date Format</label>
            <select
              value={form.dateFormat}
              onChange={(e) => setForm((p) => ({ ...p, dateFormat: e.target.value as DateFormatOption }))}
              className={inputClass}
            >
              <option value="MMM D, YYYY">MMM D, YYYY (Dec 30, 2026)</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-30)</option>
              <option value="DD/MM/YYYY">DD/MM/YYYY (30/12/2026)</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Language Preference</label>
            <select
              value={form.language}
              onChange={(e) => setForm((p) => ({ ...p, language: e.target.value as LanguageOption }))}
              className={inputClass}
            >
              <option value="English (US)">English (US)</option>
              <option value="English (UK)">English (UK)</option>
              <option value="Deutsch">Deutsch (Preference)</option>
              <option value="Français">Français (Preference)</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Currency</label>
            <select
              value={form.currency}
              onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value as CompanySettings['currency'] }))}
              className={inputClass}
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <label className={labelClass}>Tax Rate (%)</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={35}
              value={form.defaultTaxRate}
              onChange={(e) => setForm((p) => ({ ...p, defaultTaxRate: Number(e.target.value) }))}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label className={labelClass}>Invoice Prefix</label>
            <input
              type="text"
              value={form.invoicePrefix}
              onChange={(e) => setForm((p) => ({ ...p, invoicePrefix: e.target.value.toUpperCase() }))}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label className={labelClass}>Order Prefix</label>
            <input
              type="text"
              value={form.orderPrefix}
              onChange={(e) => setForm((p) => ({ ...p, orderPrefix: e.target.value.toUpperCase() }))}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label className={labelClass}>PO Prefix</label>
            <input
              type="text"
              value={form.poPrefix}
              onChange={(e) => setForm((p) => ({ ...p, poPrefix: e.target.value.toUpperCase() }))}
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">Notification Preferences</h3>
          {[
            { key: 'emailNotifications' as const, label: 'Send weekly executive digest summary' },
            { key: 'lowStockAlerts' as const, label: 'Alert when SKUs drop below minimum reorder level' },
            { key: 'overdueReminders' as const, label: 'Highlight overdue receivables in alerts & dashboard' },
            { key: 'leaveAlerts' as const, label: 'Notify managers on employee leave submissions' },
            { key: 'purchaseApprovalAlerts' as const, label: 'Notify approvers when new purchase requests arrive' },
          ].map((pref) => (
            <label key={pref.key} className="flex items-center justify-between gap-4 text-sm text-slate-700 cursor-pointer dark:text-slate-300">
              <span>{pref.label}</span>
              <input
                type="checkbox"
                checked={form[pref.key]}
                onChange={(e) => setForm((p) => ({ ...p, [pref.key]: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 accent-[var(--zyra-accent)]"
              />
            </label>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" className={btnPrimaryClass}>
            Save Changes
          </button>
        </div>
      </form>

      {/* Role & Permission Management (Demo) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Role & Permission Management
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Demo role-based navigation and action matrix. These permissions run strictly in the browser and are not production backend security.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Role:</label>
            <select
              value={state.settings.activeRole}
              onChange={(e) => {
                const next = e.target.value as UserRole;
                switchDemoRole(next);
                setSelectedRole(next);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-[var(--zyra-accent)] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3 dark:border-slate-800">
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setSelectedRole(role)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                selectedRole === role
                  ? 'bg-accent text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        {selectedRole === 'Admin' ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Administrator always retains full workspace access across all modules and actions. Select another role above to customize its demo permissions.
          </p>
        ) : null}

        <div className="space-y-4">
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">Module Access</div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {MANAGED_PAGES.map((pg) => (
                <label
                  key={pg.id}
                  className={`flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800 ${
                    selectedRole === 'Admin' ? 'opacity-60' : 'cursor-pointer hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={selectedRole === 'Admin'}
                    checked={Boolean(editedPerms.pages[pg.id])}
                    onChange={() => togglePageAccess(pg.id)}
                    className="h-3.5 w-3.5 rounded accent-[var(--zyra-accent)]"
                  />
                  <span className="text-slate-700 dark:text-slate-300">{pg.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">Action Capabilities</div>
            <div className="flex flex-wrap gap-3">
              {[
                { key: 'canCreate' as const, label: 'Create Records' },
                { key: 'canEdit' as const, label: 'Edit Records' },
                { key: 'canDelete' as const, label: 'Delete Records' },
                { key: 'canApprove' as const, label: 'Approve Workflows' },
                { key: 'canExport' as const, label: 'Export CSV / Reports' },
              ].map((act) => (
                <label
                  key={act.key}
                  className={`inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800 ${
                    selectedRole === 'Admin' ? 'opacity-60' : 'cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={selectedRole === 'Admin'}
                    checked={Boolean(editedPerms[act.key])}
                    onChange={() => toggleActionPerm(act.key)}
                    className="h-3.5 w-3.5 rounded accent-[var(--zyra-accent)]"
                  />
                  <span className="text-slate-700 dark:text-slate-300">{act.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Data Management */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Workspace Data & Backup
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          All edits persist automatically in your browser local storage. Export a JSON snapshot or restore default Zyra Flex ERP sample data.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={handleBackup} className={btnSecondaryClass}>
            <Download className="h-3.5 w-3.5" />
            Export JSON Backup
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer dark:border-red-900/60 dark:bg-transparent dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restore Default Data
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Restore default Zyra Flex data?"
        message="This clears all saved edits, custom dashboard layouts, audit history, and permissions in this browser and restores the original sample dataset."
        confirmLabel="Restore Defaults"
        onConfirm={resetDemoData}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
