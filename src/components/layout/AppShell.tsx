import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bot,
  Boxes,
  Building2,
  Calendar,
  CheckSquare,
  ChevronRight,
  FileText,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../../store/ErpContext';
import type { PageId, UserRole } from '../../types/erp';
import { formatCurrency, formatDateTime, statusTextClass } from '../../utils/format';
import { AiAssistantPanel } from '../assistant/AiAssistantPanel';
import { Avatar, ToastContainer } from '../ui/Primitives';

interface NavGroup {
  label: string;
  items: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'orders', label: 'Sales', icon: ShoppingCart },
      { id: 'invoices', label: 'Invoices', icon: FileText },
      { id: 'customers', label: 'Customers', icon: Building2 },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'inventory', label: 'Inventory', icon: Boxes },
      { id: 'procurement', label: 'Suppliers', icon: Truck },
      { id: 'finance', label: 'Finance', icon: Wallet },
      { id: 'hr', label: 'Employees', icon: Users },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { id: 'analytics', label: 'Analytics', icon: TrendingUp },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'approvals', label: 'Approvals', icon: CheckSquare },
      { id: 'calendar', label: 'Calendar', icon: Calendar },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'activity', label: 'Activity History', icon: History },
      { id: 'assistant', label: 'AI Assistant', icon: Bot },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const PAGE_LABELS: Record<PageId, string> = {
  dashboard: 'Dashboard',
  orders: 'Sales & Orders',
  invoices: 'Invoices & Billing',
  inventory: 'Inventory',
  procurement: 'Suppliers & POs',
  customers: 'Customers',
  finance: 'Finance',
  hr: 'Employees & HR',
  analytics: 'Analytics & Comparison',
  reports: 'Reports & Builder',
  approvals: 'Approvals',
  calendar: 'Smart Calendar',
  notifications: 'Notifications',
  activity: 'Activity History',
  assistant: 'AI Assistant',
  settings: 'Settings',
};

const ALL_ROLES: UserRole[] = [
  'Admin',
  'HR Manager',
  'Sales Manager',
  'Inventory Manager',
  'Finance Manager',
  'Employee',
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    activePage,
    setActivePage,
    setQuickCreateTarget,
    updateSettings,
    switchDemoRole,
    canAccessPage,
    markNotificationRead,
    markAllNotificationsRead,
    toasts,
    dismissToast,
  } = useErp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const createRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const pendingApprovalsCount = state.approvals.filter((a) => a.status === 'Pending').length;
  const collapsed = state.settings.sidebarCollapsed;
  const isDark = state.settings.theme === 'dark';

  const navCounts: Partial<Record<PageId, number>> = {
    invoices: state.invoices.filter((i) => i.status === 'Overdue').length || undefined,
    inventory: state.products.filter((p) => p.status !== 'In Stock').length || undefined,
    approvals: pendingApprovalsCount || undefined,
    notifications: unreadCount || undefined,
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setCreateMenuOpen(false);
        setNotifOpen(false);
        setRoleMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    } else {
      setSearchQuery('');
    }
  }, [searchOpen]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (createRef.current && !createRef.current.contains(e.target as Node)) setCreateMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) setRoleMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const searchResults = useMemo((): {
    id: string;
    group: string;
    title: string;
    subtitle: string;
    page: PageId;
    action?: string;
  }[] => {
    const q = searchQuery.trim().toLowerCase();
    const list: { id: string; group: string; title: string; subtitle: string; page: PageId; action?: string }[] = [];

    if (!q) {
      return [
        { id: 'act-emp', group: 'Quick Action', title: 'Add Employee', subtitle: 'Open Employees & HR form', page: 'hr', action: 'employee' },
        { id: 'act-prd', group: 'Quick Action', title: 'Add Product', subtitle: 'Create new SKU in Inventory', page: 'inventory', action: 'product' },
        { id: 'act-ord', group: 'Quick Action', title: 'Create Order', subtitle: 'Start a new sales order', page: 'orders', action: 'order' },
        { id: 'act-rep', group: 'Quick Action', title: 'Generate Report', subtitle: 'Open Advanced Report Builder', page: 'reports' },
        { id: 'act-apr', group: 'Quick Action', title: 'Review Approvals', subtitle: `${pendingApprovalsCount} pending requests`, page: 'approvals' },
      ];
    }

    state.employees.forEach((emp) => {
      if (emp.name.toLowerCase().includes(q) || emp.role.toLowerCase().includes(q) || emp.department.toLowerCase().includes(q)) {
        list.push({ id: emp.id, group: 'Employees', title: emp.name, subtitle: `${emp.role} · ${emp.department}`, page: 'hr' });
      }
    });
    state.products.forEach((p) => {
      if (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)) {
        list.push({ id: p.id, group: 'Products', title: p.name, subtitle: `${p.sku} · ${p.stock} in stock`, page: 'inventory' });
      }
    });
    state.customers.forEach((c) => {
      if (c.name.toLowerCase().includes(q) || c.contactName.toLowerCase().includes(q)) {
        list.push({ id: c.id, group: 'Customers', title: c.name, subtitle: `${c.segment} · ${c.city}`, page: 'customers' });
      }
    });
    state.vendors.forEach((v) => {
      if (v.name.toLowerCase().includes(q) || v.category.toLowerCase().includes(q)) {
        list.push({ id: v.id, group: 'Suppliers', title: v.name, subtitle: `${v.category} · ${v.location}`, page: 'procurement' });
      }
    });
    state.orders.forEach((o) => {
      if (o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)) {
        list.push({ id: o.id, group: 'Sales', title: `${o.id} — ${o.customerName}`, subtitle: `${o.status} · ${formatCurrency(o.total, state.settings.currency)}`, page: 'orders' });
      }
    });
    state.invoices.forEach((i) => {
      if (i.id.toLowerCase().includes(q) || i.customerName.toLowerCase().includes(q)) {
        list.push({ id: i.id, group: 'Invoices', title: `${i.id} — ${i.customerName}`, subtitle: `${i.status} · ${formatCurrency(i.total, state.settings.currency)}`, page: 'invoices' });
      }
    });
    state.approvals.forEach((a) => {
      if (a.title.toLowerCase().includes(q) || a.requester.toLowerCase().includes(q)) {
        list.push({ id: a.id, group: 'Approvals', title: a.title, subtitle: `${a.status} · ${a.type}`, page: 'approvals' });
      }
    });

    return list.slice(0, 14);
  }, [searchQuery, state, pendingApprovalsCount]);

  const handleNavigate = (page: PageId) => {
    setActivePage(page);
    setMobileOpen(false);
  };

  const handleQuickCreate = (target: 'order' | 'invoice' | 'product' | 'expense' | 'po' | 'employee') => {
    setCreateMenuOpen(false);
    const pageMap: Record<typeof target, PageId> = {
      order: 'orders',
      invoice: 'invoices',
      product: 'inventory',
      expense: 'finance',
      po: 'procurement',
      employee: 'hr',
    };
    setActivePage(pageMap[target]);
    setQuickCreateTarget(target);
  };

  const currentUser = state.employees[0];

  const renderSidebarContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col bg-white dark:bg-[#0F1623]">
      <div className={`flex h-16 items-center border-b border-slate-200 dark:border-slate-800 ${isCollapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zyra-accent)] rounded-md"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-white font-display text-sm font-bold tracking-tight">
            Z
          </span>
          {!isCollapsed ? (
            <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap dark:text-slate-100">
              Zyra Flex
            </span>
          ) : null}
        </button>

        {!isCollapsed ? (
          <button
            type="button"
            onClick={() => updateSettings({ sidebarCollapsed: true })}
            aria-label="Collapse sidebar"
            className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex cursor-pointer dark:hover:bg-slate-800"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {isCollapsed ? (
        <div className="hidden justify-center pt-2 lg:flex">
          <button
            type="button"
            onClick={() => updateSettings({ sidebarCollapsed: false })}
            aria-label="Expand sidebar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => canAccessPage(item.id));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {!isCollapsed ? (
                <div className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
                  {group.label}
                </div>
              ) : null}
              <ul className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  const count = navCounts[item.id];
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        title={isCollapsed ? item.label : undefined}
                        onClick={() => handleNavigate(item.id)}
                        className={`flex w-full items-center rounded-lg py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                          isCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3'
                        } ${
                          isActive
                            ? 'bg-accent-soft text-accent'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className="h-4 w-4 shrink-0" />
                          {!isCollapsed ? <span className="truncate whitespace-nowrap">{item.label}</span> : null}
                        </span>
                        {!isCollapsed && count ? (
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              item.id === 'invoices' || item.id === 'notifications'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {count}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Profile & demo role switcher */}
      <div ref={roleRef} className="relative border-t border-slate-200 p-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setRoleMenuOpen((p) => !p)}
          title="Switch demo role"
          className={`flex w-full items-center rounded-lg p-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer ${
            isCollapsed ? 'justify-center' : 'gap-2.5'
          }`}
        >
          <Avatar name={state.settings.activeUserName} src={currentUser?.avatarUrl} size="sm" />
          {!isCollapsed ? (
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-slate-900 dark:text-slate-100">
                {state.settings.activeUserName}
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {state.settings.activeRole} · Demo
              </div>
            </div>
          ) : null}
        </button>

        {roleMenuOpen ? (
          <div className="absolute bottom-16 left-3 z-50 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-700 dark:bg-[#111827]">
            <div className="border-b border-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-400 dark:border-slate-800">
              Switch Demo Role
            </div>
            {ALL_ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  switchDemoRole(r);
                  setRoleMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-xs cursor-pointer ${
                  state.settings.activeRole === r
                    ? 'bg-accent-soft font-semibold text-accent'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>{r}</span>
                {state.settings.activeRole === r ? <span className="font-mono text-[10px]">Active</span> : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-[#0F172A] dark:bg-[#0B0F17] dark:text-[#F1F5F9]">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden shrink-0 border-r border-slate-200 transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen dark:border-slate-800 ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen ? (
        <div
          className="no-print fixed inset-0 z-50 flex bg-slate-950/50 lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="h-full w-64 border-r border-slate-200 shadow-2xl dark:border-slate-800">
            {renderSidebarContent(false)}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-[#0F1623]/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap dark:text-slate-500">
                {state.settings.companyName}
              </span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-slate-300 sm:inline dark:text-slate-600" />
              <span className="truncate font-display font-semibold text-slate-900 dark:text-slate-100">
                {PAGE_LABELS[activePage]}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Search */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-800 cursor-pointer sm:px-3 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline whitespace-nowrap">Search...</span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 md:inline dark:border-slate-700 dark:bg-slate-800">
                ⌘K
              </kbd>
            </button>

            {/* AI Assistant drawer trigger */}
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              aria-label="Open Zyra AI Business Assistant"
              title="Zyra AI Assistant"
              className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer sm:px-3 ${
                assistantOpen
                  ? 'border-[var(--zyra-accent)] bg-accent-soft text-accent'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-[var(--zyra-accent)] hover:text-accent dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Bot className="h-4 w-4 shrink-0" />
              <span className="hidden xl:inline">Zyra AI</span>
            </button>

            {/* Smart Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label="Open notifications"
                title="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-semibold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="fixed left-4 right-4 top-16 z-50 rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-11 sm:w-80 dark:border-slate-700 dark:bg-[#111827]">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                    <span className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    ) : null}
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {state.notifications.slice(0, 5).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id, true);
                          setActivePage(n.targetPage);
                          setNotifOpen(false);
                        }}
                        className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-800/60 ${
                          n.read ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className={`font-medium ${statusTextClass(n.priority)}`}>
                            {n.priority} · {n.category}
                          </span>
                          <span className="text-slate-400 tabular-nums">{formatDateTime(n.timestamp)}</span>
                        </div>
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-100">{n.title}</div>
                        <div className="line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">{n.message}</div>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('notifications');
                      setNotifOpen(false);
                    }}
                    className="w-full border-t border-slate-100 py-2.5 text-center text-xs font-medium text-accent hover:bg-slate-50 cursor-pointer dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    Open Notification Centre
                  </button>
                </div>
              ) : null}
            </div>

            {/* Theme switcher */}
            <button
              type="button"
              onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Quick Create */}
            <div ref={createRef} className="relative">
              <button
                type="button"
                onClick={() => setCreateMenuOpen((prev) => !prev)}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Create</span>
              </button>

              {createMenuOpen ? (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg dark:border-slate-700 dark:bg-[#111827]">
                  {[
                    { key: 'order' as const, label: 'Create Order', icon: ShoppingCart },
                    { key: 'invoice' as const, label: 'New Invoice', icon: FileText },
                    { key: 'product' as const, label: 'Add Product', icon: Boxes },
                    { key: 'employee' as const, label: 'Add Employee', icon: Users },
                    { key: 'po' as const, label: 'Purchase Order', icon: Truck },
                    { key: 'expense' as const, label: 'Log Expense', icon: Receipt },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleQuickCreate(item.key)}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <Icon className="h-3.5 w-3.5 text-slate-400" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Global Search Palette */}
      {searchOpen ? (
        <div
          className="no-print fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 px-4 pt-20 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#111827]">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employees, products, customers, suppliers, orders..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-xs font-mono text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {searchResults.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500">
                  No matching records found for “{searchQuery}”.
                </div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={`${res.group}-${res.id}`}
                    type="button"
                    onClick={() => {
                      setActivePage(res.page);
                      if (res.action) setQuickCreateTarget(res.action);
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-100 cursor-pointer dark:hover:bg-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {res.title}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {res.subtitle}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500">{res.group}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      <AiAssistantPanel open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
