import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ACCENT_PRESETS, DEFAULT_ROLE_PERMISSIONS, getDefaultLayoutForRole } from '../data/dashboardTemplates';
import { SEED_STATE } from '../data/seedData';
import type {
  AppNotification,
  ApprovalRequest,
  ApprovalStatus,
  AuditCategory,
  AuditEntry,
  CalendarEvent,
  CompanySettings,
  Customer,
  DashboardLayoutConfig,
  Employee,
  EmployeeStatus,
  ErpState,
  Expense,
  ExpenseStatus,
  Invoice,
  InvoiceStatus,
  NotificationCategory,
  NotificationPriority,
  OrderStatus,
  PageId,
  Product,
  PurchaseOrder,
  PurchaseOrderStatus,
  RolePermissions,
  SalesOrder,
  ToastMessage,
  UserRole,
  Vendor,
} from '../types/erp';
import { computeProductStatus, todayISO } from '../utils/format';

export interface AssistantMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  highlights?: { label: string; value: string }[];
  actions?: { label: string; description: string; page: PageId }[];
  error?: boolean;
  retryQuestion?: string;
}

const STORAGE_KEY = 'zyra_flex_erp_state_v2';

const VALID_PAGES: Set<PageId> = new Set([
  'dashboard',
  'orders',
  'invoices',
  'inventory',
  'procurement',
  'customers',
  'finance',
  'hr',
  'analytics',
  'reports',
  'approvals',
  'calendar',
  'notifications',
  'activity',
  'assistant',
  'settings',
]);

const HASH_ALIASES: Record<string, PageId> = {
  sales: 'orders',
  employees: 'hr',
  suppliers: 'procurement',
  overview: 'dashboard',
  'audit-log': 'activity',
  'ai-assistant': 'assistant',
};

function readPageFromHash(): PageId {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (!raw) return 'dashboard';
  if (HASH_ALIASES[raw]) return HASH_ALIASES[raw];
  if (VALID_PAGES.has(raw as PageId)) return raw as PageId;
  return 'dashboard';
}

interface ErpContextValue {
  state: ErpState;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  quickCreateTarget: string | null;
  setQuickCreateTarget: (target: string | null) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  assistantMessages: AssistantMessageItem[];
  setAssistantMessages: React.Dispatch<React.SetStateAction<AssistantMessageItem[]>>;

  // Permissions helper
  activePermissions: RolePermissions;
  canAccessPage: (page: PageId) => boolean;

  // Orders
  addOrder: (order: Omit<SalesOrder, 'id'>) => SalesOrder;
  updateOrderStatus: (id: string, status: OrderStatus) => void;
  deleteOrder: (id: string) => void;

  // Invoices
  addInvoice: (invoice: Omit<Invoice, 'id'>) => Invoice;
  updateInvoiceStatus: (id: string, status: InvoiceStatus) => void;
  deleteInvoice: (id: string) => void;

  // Products
  addProduct: (product: Omit<Product, 'id' | 'status' | 'lastUpdated'>) => Product;
  updateProduct: (id: string, updates: Partial<Omit<Product, 'id'>>) => void;
  adjustStock: (id: string, delta: number, reason?: string) => void;
  deleteProduct: (id: string) => void;

  // Vendors & POs
  addVendor: (vendor: Omit<Vendor, 'id'>) => Vendor;
  updateVendor: (id: string, updates: Partial<Omit<Vendor, 'id'>>) => void;
  deleteVendor: (id: string) => void;
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id'>) => PurchaseOrder;
  updatePurchaseOrderStatus: (id: string, status: PurchaseOrderStatus) => void;
  deletePurchaseOrder: (id: string) => void;

  // Customers
  addCustomer: (customer: Omit<Customer, 'id'>) => Customer;
  updateCustomer: (id: string, updates: Partial<Omit<Customer, 'id'>>) => void;
  deleteCustomer: (id: string) => void;

  // Expenses
  addExpense: (expense: Omit<Expense, 'id'>) => Expense;
  updateExpenseStatus: (id: string, status: ExpenseStatus) => void;
  deleteExpense: (id: string) => void;

  // Employees
  addEmployee: (employee: Omit<Employee, 'id'>) => Employee;
  updateEmployee: (id: string, updates: Partial<Omit<Employee, 'id'>>) => void;
  updateEmployeeStatus: (id: string, status: EmployeeStatus) => void;
  deleteEmployee: (id: string) => void;
  runPayroll: () => void;

  // Notifications
  addNotification: (notif: {
    title: string;
    message: string;
    category: NotificationCategory;
    priority: NotificationPriority;
    targetPage: PageId;
  }) => void;
  markNotificationRead: (id: string, read: boolean) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;

  // Approvals
  addApprovalRequest: (req: Omit<ApprovalRequest, 'id' | 'status' | 'history' | 'submittedDate'>) => ApprovalRequest;
  decideApproval: (id: string, status: Exclude<ApprovalStatus, 'Pending'>, comment?: string) => void;
  deleteApproval: (id: string) => void;

  // Calendar
  addCalendarEvent: (evt: Omit<CalendarEvent, 'id'>) => CalendarEvent;
  updateCalendarEvent: (id: string, updates: Partial<Omit<CalendarEvent, 'id'>>) => void;
  deleteCalendarEvent: (id: string) => void;

  // Audit Log
  logAudit: (category: AuditCategory, action: string, recordId?: string, details?: string) => void;
  clearAuditLog: () => void;

  // Dashboard Layout
  getActiveDashboardLayout: () => DashboardLayoutConfig;
  saveDashboardLayout: (config: DashboardLayoutConfig, targetRole?: UserRole) => void;
  resetDashboardLayout: (targetRole?: UserRole) => void;

  // Role permissions
  updateRolePermissions: (role: UserRole, next: RolePermissions) => void;
  switchDemoRole: (role: UserRole) => void;

  // Settings
  updateSettings: (updates: Partial<CompanySettings>) => void;
  resetDemoData: () => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

function loadInitialState(): ErpState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('zyra_erp_state_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ErpState>;
      if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.products) && parsed.settings) {
        return {
          ...SEED_STATE,
          ...parsed,
          settings: { ...SEED_STATE.settings, ...parsed.settings },
          stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : SEED_STATE.stockMovements,
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : SEED_STATE.notifications,
          approvals: Array.isArray(parsed.approvals) ? parsed.approvals : SEED_STATE.approvals,
          calendarEvents: Array.isArray(parsed.calendarEvents) ? parsed.calendarEvents : SEED_STATE.calendarEvents,
          auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : SEED_STATE.auditLog,
          dashboardLayoutsByRole: parsed.dashboardLayoutsByRole || SEED_STATE.dashboardLayoutsByRole,
          rolePermissions: parsed.rolePermissions
            ? { ...DEFAULT_ROLE_PERMISSIONS, ...parsed.rolePermissions }
            : DEFAULT_ROLE_PERMISSIONS,
          monthlyHistory: SEED_STATE.monthlyHistory.map((m, idx) => ({
            ...m,
            ...(parsed.monthlyHistory?.[idx] || {}),
            prevYearRevenue: m.prevYearRevenue,
          })),
        };
      }
    }
  } catch {
    // Fall back to seed data
  }
  return SEED_STATE;
}

function nextId(prefix: string, existingIds: string[], start = 1000): string {
  const maxNum = existingIds.reduce((max, id) => {
    const match = id.match(/(\d+)$/);
    if (!match) return max;
    return Math.max(max, Number.parseInt(match[1], 10));
  }, start);
  return `${prefix}-${maxNum + 1}`;
}

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ErpState>(loadInitialState);
  const [activePage, setActivePageState] = useState<PageId>(readPageFromHash);
  const [quickCreateTarget, setQuickCreateTarget] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessageItem[]>([]);

  // Hash-based routing with browser back/forward support
  const setActivePage = useCallback((page: PageId) => {
    setActivePageState(page);
    const targetHash = `#/${page}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setActivePageState(readPageFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, []);

  // Persist state in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Sync Tailwind v4 dark mode class
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  // Sync dynamic custom accent color CSS variables
  useEffect(() => {
    const preset = ACCENT_PRESETS[state.settings.accentColor] || ACCENT_PRESETS.cobalt;
    const root = document.documentElement;
    root.style.setProperty('--zyra-accent', preset.hex);
    root.style.setProperty('--zyra-accent-hover', preset.hover);
    root.style.setProperty('--zyra-accent-soft', preset.soft);
  }, [state.settings.accentColor]);

  const activePermissions =
    state.rolePermissions[state.settings.activeRole] || DEFAULT_ROLE_PERMISSIONS.Admin;

  const canAccessPage = useCallback(
    (page: PageId) => {
      if (state.settings.activeRole === 'Admin') return true;
      return Boolean(activePermissions.pages[page]);
    },
    [state.settings.activeRole, activePermissions],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const createAuditEntry = (
    prev: ErpState,
    category: AuditCategory,
    action: string,
    recordId?: string,
    details?: string,
  ): AuditEntry => ({
    id: nextId('LOG', prev.auditLog.map((a) => a.id), 106),
    timestamp: new Date().toISOString(),
    action,
    category,
    user: prev.settings.activeUserName || 'Elena Rostova',
    role: prev.settings.activeRole,
    recordId,
    details,
  });

  const logAudit = useCallback(
    (category: AuditCategory, action: string, recordId?: string, details?: string) => {
      setState((prev) => ({
        ...prev,
        auditLog: [createAuditEntry(prev, category, action, recordId, details), ...prev.auditLog].slice(0, 200),
      }));
    },
    [],
  );

  // Notifications
  const addNotification = useCallback(
    (input: {
      title: string;
      message: string;
      category: NotificationCategory;
      priority: NotificationPriority;
      targetPage: PageId;
    }) => {
      setState((prev) => {
        const notif: AppNotification = {
          id: nextId('NTF', prev.notifications.map((n) => n.id), 6),
          ...input,
          timestamp: new Date().toISOString(),
          read: false,
        };
        return { ...prev, notifications: [notif, ...prev.notifications] };
      });
    },
    [],
  );

  const markNotificationRead = useCallback((id: string, read: boolean) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    pushToast({ type: 'info', title: 'All notifications marked read' });
  }, [pushToast]);

  const deleteNotification = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== id),
    }));
  }, []);

  // Orders
  const addOrder = useCallback(
    (input: Omit<SalesOrder, 'id'>): SalesOrder => {
      const created: SalesOrder = {
        ...input,
        id: nextId(state.settings.orderPrefix, state.orders.map((o) => o.id), 2048),
      };
      setState((prev) => ({
        ...prev,
        orders: [created, ...prev.orders],
        customers: prev.customers.map((c) =>
          c.id === created.customerId
            ? {
                ...c,
                ordersCount: c.ordersCount + 1,
                totalSpent: c.totalSpent + created.total,
                lastOrderDate: created.date,
              }
            : c,
        ),
        auditLog: [createAuditEntry(prev, 'Sales', `Created sales order ${created.id}`, created.id, `${created.customerName} ($${created.total.toFixed(2)})`), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({
        type: 'success',
        title: `Sales order ${created.id} created`,
        description: `${created.customerName} · $${created.total.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      });
      return created;
    },
    [state.orders, state.settings.orderPrefix, pushToast],
  );

  const updateOrderStatus = useCallback(
    (id: string, status: OrderStatus) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === id ? { ...o, status } : o)),
        auditLog: [createAuditEntry(prev, 'Sales', `Updated order ${id} status to ${status}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Order ${id} updated`, description: `Status changed to ${status}.` });
    },
    [pushToast],
  );

  const deleteOrder = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.filter((o) => o.id !== id),
        auditLog: [createAuditEntry(prev, 'Sales', `Deleted sales order ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Order ${id} removed` });
    },
    [pushToast],
  );

  // Invoices
  const addInvoice = useCallback(
    (input: Omit<Invoice, 'id'>): Invoice => {
      const created: Invoice = {
        ...input,
        id: nextId(state.settings.invoicePrefix, state.invoices.map((i) => i.id), 4109),
      };
      setState((prev) => ({
        ...prev,
        invoices: [created, ...prev.invoices],
        customers: prev.customers.map((c) =>
          c.id === created.customerId && created.status !== 'Paid' && created.status !== 'Draft'
            ? { ...c, openBalance: c.openBalance + (created.total - created.amountPaid) }
            : c,
        ),
        auditLog: [createAuditEntry(prev, 'Invoices', `Issued invoice ${created.id}`, created.id, `${created.customerName} ($${created.total.toFixed(2)})`), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({
        type: 'success',
        title: `Invoice ${created.id} issued`,
        description: `${created.customerName} · Status: ${created.status}`,
      });
      return created;
    },
    [state.invoices, state.settings.invoicePrefix, pushToast],
  );

  const updateInvoiceStatus = useCallback(
    (id: string, status: InvoiceStatus) => {
      setState((prev) => {
        const target = prev.invoices.find((i) => i.id === id);
        if (!target) return prev;
        const wasOpen = target.status === 'Sent' || target.status === 'Overdue';
        const isNowPaid = status === 'Paid';
        const amountPaid = isNowPaid ? target.total : status === 'Draft' ? 0 : target.amountPaid;
        return {
          ...prev,
          invoices: prev.invoices.map((i) => (i.id === id ? { ...i, status, amountPaid } : i)),
          customers: prev.customers.map((c) => {
            if (c.id !== target.customerId) return c;
            if (wasOpen && isNowPaid) {
              return { ...c, openBalance: Math.max(0, c.openBalance - target.total) };
            }
            if (target.status === 'Paid' && (status === 'Sent' || status === 'Overdue')) {
              return { ...c, openBalance: c.openBalance + target.total };
            }
            if (target.status === 'Draft' && (status === 'Sent' || status === 'Overdue')) {
              return { ...c, openBalance: c.openBalance + target.total };
            }
            return c;
          }),
          auditLog: [createAuditEntry(prev, 'Invoices', `Marked invoice ${id} as ${status}`, id), ...prev.auditLog].slice(0, 200),
        };
      });
      pushToast({ type: status === 'Paid' ? 'success' : 'info', title: `Invoice ${id} marked ${status}` });
    },
    [pushToast],
  );

  const deleteInvoice = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.filter((i) => i.id !== id),
        auditLog: [createAuditEntry(prev, 'Invoices', `Deleted invoice ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Invoice ${id} deleted` });
    },
    [pushToast],
  );

  // Products
  const addProduct = useCallback(
    (input: Omit<Product, 'id' | 'status' | 'lastUpdated'>): Product => {
      const created: Product = {
        ...input,
        id: nextId('PRD', state.products.map((p) => p.id), 108),
        status: computeProductStatus(input.stock, input.reorderLevel),
        lastUpdated: todayISO(),
      };
      setState((prev) => ({
        ...prev,
        products: [created, ...prev.products],
        stockMovements: [
          {
            id: nextId('MOV', prev.stockMovements.map((m) => m.id), 304),
            productId: created.id,
            productName: created.name,
            sku: created.sku,
            delta: created.stock,
            newStock: created.stock,
            reason: 'Opening inventory balance',
            date: todayISO(),
            user: prev.settings.activeUserName,
          },
          ...prev.stockMovements,
        ],
        auditLog: [createAuditEntry(prev, 'Inventory', `Added product SKU ${created.sku}`, created.id, created.name), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: `SKU ${created.sku} added`, description: created.name });
      return created;
    },
    [state.products, pushToast],
  );

  const updateProduct = useCallback(
    (id: string, updates: Partial<Omit<Product, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id !== id) return p;
          const next = { ...p, ...updates, lastUpdated: todayISO() };
          next.status = computeProductStatus(next.stock, next.reorderLevel);
          return next;
        }),
        auditLog: [createAuditEntry(prev, 'Inventory', `Updated product ${updates.sku || id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: 'Product updated' });
    },
    [pushToast],
  );

  const adjustStock = useCallback(
    (id: string, delta: number, reason = 'Manual stock adjustment') => {
      setState((prev) => {
        const prod = prev.products.find((p) => p.id === id);
        if (!prod) return prev;
        const nextStock = Math.max(0, prod.stock + delta);
        const nextStatus = computeProductStatus(nextStock, prod.reorderLevel);
        const alerts = [...prev.notifications];
        if (nextStatus !== 'In Stock' && prod.status === 'In Stock' && prev.settings.lowStockAlerts) {
          alerts.unshift({
            id: nextId('NTF', alerts.map((n) => n.id), 6),
            title: `${prod.name} is ${nextStatus}`,
            message: `SKU ${prod.sku} now has ${nextStock} units (reorder threshold: ${prod.reorderLevel}).`,
            category: 'Inventory',
            priority: nextStock === 0 ? 'High' : 'Medium',
            timestamp: new Date().toISOString(),
            read: false,
            targetPage: 'inventory',
          });
        }
        return {
          ...prev,
          products: prev.products.map((p) =>
            p.id === id ? { ...p, stock: nextStock, status: nextStatus, lastUpdated: todayISO() } : p,
          ),
          stockMovements: [
            {
              id: nextId('MOV', prev.stockMovements.map((m) => m.id), 304),
              productId: prod.id,
              productName: prod.name,
              sku: prod.sku,
              delta,
              newStock: nextStock,
              reason,
              date: todayISO(),
              user: prev.settings.activeUserName,
            },
            ...prev.stockMovements,
          ].slice(0, 100),
          notifications: alerts,
          auditLog: [createAuditEntry(prev, 'Inventory', `Adjusted stock for ${prod.sku} (${delta >= 0 ? `+${delta}` : delta})`, prod.id, `New stock: ${nextStock}`), ...prev.auditLog].slice(0, 200),
        };
      });
      pushToast({ type: 'info', title: `Stock adjusted (${delta >= 0 ? `+${delta}` : delta})` });
    },
    [pushToast],
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
        auditLog: [createAuditEntry(prev, 'Inventory', `Deleted product ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: 'Product removed from catalog' });
    },
    [pushToast],
  );

  // Vendors & POs
  const addVendor = useCallback(
    (input: Omit<Vendor, 'id'>): Vendor => {
      const created: Vendor = {
        ...input,
        id: nextId('VND', state.vendors.map((v) => v.id), 5),
      };
      setState((prev) => ({
        ...prev,
        vendors: [created, ...prev.vendors],
        auditLog: [createAuditEntry(prev, 'Procurement', `Added supplier ${created.name}`, created.id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: `Supplier ${created.name} added` });
      return created;
    },
    [state.vendors, pushToast],
  );

  const updateVendor = useCallback(
    (id: string, updates: Partial<Omit<Vendor, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        vendors: prev.vendors.map((v) => (v.id === id ? { ...v, ...updates } : v)),
        auditLog: [createAuditEntry(prev, 'Procurement', `Updated supplier ${updates.name || id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: 'Supplier details saved' });
    },
    [pushToast],
  );

  const deleteVendor = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        vendors: prev.vendors.filter((v) => v.id !== id),
        auditLog: [createAuditEntry(prev, 'Procurement', `Deleted supplier ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: 'Supplier removed' });
    },
    [pushToast],
  );

  const addPurchaseOrder = useCallback(
    (input: Omit<PurchaseOrder, 'id'>): PurchaseOrder => {
      const created: PurchaseOrder = {
        ...input,
        id: nextId(state.settings.poPrefix, state.purchaseOrders.map((po) => po.id), 8812),
      };
      setState((prev) => ({
        ...prev,
        purchaseOrders: [created, ...prev.purchaseOrders],
        vendors: prev.vendors.map((v) =>
          v.id === created.vendorId ? { ...v, totalSpend: v.totalSpend + created.total } : v,
        ),
        auditLog: [createAuditEntry(prev, 'Procurement', `Created purchase order ${created.id}`, created.id, `${created.vendorName} ($${created.total.toLocaleString()})`), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({
        type: 'success',
        title: `Purchase order ${created.id} created`,
        description: `${created.vendorName} · ${created.items.length} line item(s)`,
      });
      return created;
    },
    [state.purchaseOrders, state.settings.poPrefix, pushToast],
  );

  const updatePurchaseOrderStatus = useCallback(
    (id: string, status: PurchaseOrderStatus) => {
      setState((prev) => {
        const target = prev.purchaseOrders.find((p) => p.id === id);
        if (!target) return prev;
        const shouldReceiveStock = status === 'Received' && target.status !== 'Received';
        const nextMovements = [...prev.stockMovements];
        const nextProducts = shouldReceiveStock
          ? prev.products.map((prod) => {
              const match = target.items.find((it) => it.productId === prod.id);
              if (!match) return prod;
              const nextStock = prod.stock + match.quantity;
              nextMovements.unshift({
                id: nextId('MOV', nextMovements.map((m) => m.id), 304),
                productId: prod.id,
                productName: prod.name,
                sku: prod.sku,
                delta: match.quantity,
                newStock: nextStock,
                reason: `Received ${id}`,
                date: todayISO(),
                user: prev.settings.activeUserName,
              });
              return {
                ...prod,
                stock: nextStock,
                status: computeProductStatus(nextStock, prod.reorderLevel),
                lastUpdated: todayISO(),
              };
            })
          : prev.products;

        return {
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((p) => (p.id === id ? { ...p, status } : p)),
          products: nextProducts,
          stockMovements: nextMovements.slice(0, 100),
          auditLog: [createAuditEntry(prev, 'Procurement', `Marked PO ${id} as ${status}`, id), ...prev.auditLog].slice(0, 200),
        };
      });
      pushToast({
        type: 'success',
        title: `PO ${id} marked ${status}`,
        description: status === 'Received' ? 'Inventory stock counts have been replenished.' : undefined,
      });
    },
    [pushToast],
  );

  const deletePurchaseOrder = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        purchaseOrders: prev.purchaseOrders.filter((p) => p.id !== id),
        auditLog: [createAuditEntry(prev, 'Procurement', `Deleted PO ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Purchase order ${id} deleted` });
    },
    [pushToast],
  );

  // Customers
  const addCustomer = useCallback(
    (input: Omit<Customer, 'id'>): Customer => {
      const created: Customer = {
        ...input,
        id: nextId('CUS', state.customers.map((c) => c.id), 6),
      };
      setState((prev) => ({
        ...prev,
        customers: [created, ...prev.customers],
        auditLog: [createAuditEntry(prev, 'Customers', `Added customer ${created.name}`, created.id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: `Customer ${created.name} added` });
      return created;
    },
    [state.customers, pushToast],
  );

  const updateCustomer = useCallback(
    (id: string, updates: Partial<Omit<Customer, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        auditLog: [createAuditEntry(prev, 'Customers', `Updated customer ${updates.name || id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: 'Customer record updated' });
    },
    [pushToast],
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
        auditLog: [createAuditEntry(prev, 'Customers', `Deleted customer ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: 'Customer deleted' });
    },
    [pushToast],
  );

  // Expenses
  const addExpense = useCallback(
    (input: Omit<Expense, 'id'>): Expense => {
      const created: Expense = {
        ...input,
        id: nextId('EXP', state.expenses.map((e) => e.id), 908),
      };
      setState((prev) => ({
        ...prev,
        expenses: [created, ...prev.expenses],
        auditLog: [createAuditEntry(prev, 'Finance', `Logged expense ${created.id}`, created.id, `${created.vendor} ($${created.amount.toLocaleString()})`), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({
        type: 'success',
        title: `Expense ${created.id} logged`,
        description: `${created.vendor} · $${created.amount.toLocaleString()}`,
      });
      return created;
    },
    [state.expenses, pushToast],
  );

  const updateExpenseStatus = useCallback(
    (id: string, status: ExpenseStatus) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === id ? { ...e, status } : e)),
        auditLog: [createAuditEntry(prev, 'Finance', `Marked expense ${id} as ${status}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Expense ${id} marked ${status}` });
    },
    [pushToast],
  );

  const deleteExpense = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
        auditLog: [createAuditEntry(prev, 'Finance', `Deleted expense ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Expense ${id} deleted` });
    },
    [pushToast],
  );

  // Employees
  const addEmployee = useCallback(
    (input: Omit<Employee, 'id'>): Employee => {
      const created: Employee = {
        ...input,
        id: nextId('EMP', state.employees.map((e) => e.id), 8),
      };
      setState((prev) => ({
        ...prev,
        employees: [created, ...prev.employees],
        notifications: [
          {
            id: nextId('NTF', prev.notifications.map((n) => n.id), 6),
            title: `New employee added: ${created.name}`,
            message: `${created.role} joined ${created.department} (${created.location}).`,
            category: 'HR',
            priority: 'Low',
            timestamp: new Date().toISOString(),
            read: false,
            targetPage: 'hr',
          },
          ...prev.notifications,
        ],
        auditLog: [createAuditEntry(prev, 'HR', `Added employee ${created.name}`, created.id, `${created.role} · ${created.department}`), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: `${created.name} added to team` });
      return created;
    },
    [state.employees, pushToast],
  );

  const updateEmployee = useCallback(
    (id: string, updates: Partial<Omit<Employee, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === id ? { ...e, ...updates } : e)),
        auditLog: [createAuditEntry(prev, 'HR', `Updated employee profile ${updates.name || id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: 'Employee profile updated' });
    },
    [pushToast],
  );

  const updateEmployeeStatus = useCallback(
    (id: string, status: EmployeeStatus) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === id ? { ...e, status } : e)),
        auditLog: [createAuditEntry(prev, 'HR', `Updated employee ${id} status to ${status}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Employee status set to ${status}` });
    },
    [pushToast],
  );

  const deleteEmployee = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.filter((e) => e.id !== id),
        auditLog: [createAuditEntry(prev, 'HR', `Removed employee ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: 'Employee record removed' });
    },
    [pushToast],
  );

  const runPayroll = useCallback(() => {
    const biweeklyTotal = Math.round(state.employees.reduce((sum, emp) => sum + emp.salary / 26, 0));
    const created: Expense = {
      id: nextId('EXP', state.expenses.map((e) => e.id), 908),
      date: todayISO(),
      category: 'Payroll',
      vendor: 'Zyra Payroll Run',
      description: `Bi-weekly payroll distribution (${state.employees.length} employees)`,
      amount: biweeklyTotal,
      paymentMethod: 'ACH',
      reference: `PR-${todayISO().replace(/-/g, '')}`,
      status: 'Approved',
      submittedBy: state.settings.activeUserName,
    };
    setState((prev) => ({
      ...prev,
      expenses: [created, ...prev.expenses],
      auditLog: [createAuditEntry(prev, 'Finance', `Executed bi-weekly payroll run ${created.id}`, created.id, `$${biweeklyTotal.toLocaleString()}`), ...prev.auditLog].slice(0, 200),
    }));
    pushToast({
      type: 'success',
      title: 'Payroll run completed',
      description: `$${biweeklyTotal.toLocaleString()} logged to Finance ledger (${created.id}).`,
    });
  }, [state.employees, state.expenses, state.settings.activeUserName, pushToast]);

  // Approvals
  const addApprovalRequest = useCallback(
    (input: Omit<ApprovalRequest, 'id' | 'status' | 'history' | 'submittedDate'>): ApprovalRequest => {
      const created: ApprovalRequest = {
        ...input,
        id: nextId('APR', state.approvals.map((a) => a.id), 506),
        submittedDate: todayISO(),
        status: 'Pending',
        history: [
          {
            id: `AH-${Date.now()}`,
            action: `Submitted ${input.type}`,
            by: input.requester,
            role: state.settings.activeRole,
            timestamp: new Date().toISOString(),
          },
        ],
      };
      setState((prev) => ({
        ...prev,
        approvals: [created, ...prev.approvals],
        notifications: [
          {
            id: nextId('NTF', prev.notifications.map((n) => n.id), 6),
            title: `New ${created.type.toLowerCase()} pending`,
            message: `${created.title} submitted by ${created.requester}.`,
            category: created.type === 'Leave Request' ? 'HR' : created.type === 'Purchase Request' ? 'Procurement' : 'Finance',
            priority: created.priority,
            timestamp: new Date().toISOString(),
            read: false,
            targetPage: 'approvals',
          },
          ...prev.notifications,
        ],
        auditLog: [createAuditEntry(prev, 'Approvals', `Submitted ${created.type} ${created.id}`, created.id, created.title), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: `Request ${created.id} submitted` });
      return created;
    },
    [state.approvals, state.settings.activeRole, pushToast],
  );

  const decideApproval = useCallback(
    (id: string, status: Exclude<ApprovalStatus, 'Pending'>, comment?: string) => {
      setState((prev) => ({
        ...prev,
        approvals: prev.approvals.map((req) =>
          req.id === id
            ? {
                ...req,
                status,
                comments: comment?.trim() || req.comments,
                history: [
                  ...req.history,
                  {
                    id: `AH-${Date.now()}`,
                    action: status,
                    by: prev.settings.activeUserName,
                    role: prev.settings.activeRole,
                    timestamp: new Date().toISOString(),
                    comment: comment?.trim() || undefined,
                  },
                ],
              }
            : req,
        ),
        auditLog: [createAuditEntry(prev, 'Approvals', `${status} request ${id}`, id, comment?.trim() || undefined), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({
        type: status === 'Approved' ? 'success' : 'warning',
        title: `Request ${id} ${status.toLowerCase()}`,
      });
    },
    [pushToast],
  );

  const deleteApproval = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        approvals: prev.approvals.filter((a) => a.id !== id),
        auditLog: [createAuditEntry(prev, 'Approvals', `Deleted approval request ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Request ${id} removed` });
    },
    [pushToast],
  );

  // Calendar Events
  const addCalendarEvent = useCallback(
    (input: Omit<CalendarEvent, 'id'>): CalendarEvent => {
      const created: CalendarEvent = {
        ...input,
        id: nextId('EVT', state.calendarEvents.map((e) => e.id), 10),
      };
      setState((prev) => ({
        ...prev,
        calendarEvents: [...prev.calendarEvents, created],
        auditLog: [createAuditEntry(prev, 'Calendar', `Scheduled event: ${created.title}`, created.id, created.date), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: `Event "${created.title}" added` });
      return created;
    },
    [state.calendarEvents, pushToast],
  );

  const updateCalendarEvent = useCallback(
    (id: string, updates: Partial<Omit<CalendarEvent, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.map((e) => (e.id === id ? { ...e, ...updates } : e)),
        auditLog: [createAuditEntry(prev, 'Calendar', `Updated event ${updates.title || id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: 'Calendar event updated' });
    },
    [pushToast],
  );

  const deleteCalendarEvent = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
        auditLog: [createAuditEntry(prev, 'Calendar', `Deleted event ${id}`, id), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: 'Calendar event removed' });
    },
    [pushToast],
  );

  const clearAuditLog = useCallback(() => {
    setState((prev) => ({ ...prev, auditLog: [] }));
    pushToast({ type: 'info', title: 'Activity history cleared' });
  }, [pushToast]);

  // Dashboard Layouts per Role
  const getActiveDashboardLayout = useCallback((): DashboardLayoutConfig => {
    const role = state.settings.activeRole;
    return state.dashboardLayoutsByRole[role] || getDefaultLayoutForRole(role);
  }, [state.dashboardLayoutsByRole, state.settings.activeRole]);

  const saveDashboardLayout = useCallback(
    (config: DashboardLayoutConfig, targetRole?: UserRole) => {
      const role = targetRole || state.settings.activeRole;
      setState((prev) => ({
        ...prev,
        dashboardLayoutsByRole: { ...prev.dashboardLayoutsByRole, [role]: config },
        auditLog: [createAuditEntry(prev, 'Dashboard', `Saved dashboard layout (${config.templateName})`, role), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: `Dashboard layout saved for ${role}` });
    },
    [state.settings.activeRole, pushToast],
  );

  const resetDashboardLayout = useCallback(
    (targetRole?: UserRole) => {
      const role = targetRole || state.settings.activeRole;
      const fresh = getDefaultLayoutForRole(role);
      setState((prev) => ({
        ...prev,
        dashboardLayoutsByRole: { ...prev.dashboardLayoutsByRole, [role]: fresh },
        auditLog: [createAuditEntry(prev, 'Dashboard', `Reset dashboard layout to default`, role), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Layout reset for ${role}` });
    },
    [state.settings.activeRole, pushToast],
  );

  // Role permissions
  const updateRolePermissions = useCallback(
    (role: UserRole, next: RolePermissions) => {
      setState((prev) => ({
        ...prev,
        rolePermissions: { ...prev.rolePermissions, [role]: next },
        auditLog: [createAuditEntry(prev, 'Settings', `Updated demo permissions for ${role}`, role), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'success', title: `Demo permissions updated for ${role}` });
    },
    [pushToast],
  );

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, activeRole: role },
        auditLog: [createAuditEntry(prev, 'Settings', `Switched active demo role to ${role}`, role), ...prev.auditLog].slice(0, 200),
      }));
      pushToast({ type: 'info', title: `Active demo role: ${role}`, description: 'Dashboard layout and navigation updated.' });
    },
    [pushToast],
  );

  // Settings
  const updateSettings = useCallback(
    (updates: Partial<CompanySettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...updates },
        auditLog:
          Object.keys(updates).length === 1 && ('theme' in updates || 'sidebarCollapsed' in updates)
            ? prev.auditLog
            : [createAuditEntry(prev, 'Settings', 'Updated workspace preferences'), ...prev.auditLog].slice(0, 200),
      }));
      if (Object.keys(updates).length > 1 || (!('theme' in updates) && !('sidebarCollapsed' in updates))) {
        pushToast({ type: 'success', title: 'Settings saved' });
      }
    },
    [pushToast],
  );

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('zyra_erp_state_v1');
    setState(SEED_STATE);
    pushToast({ type: 'info', title: 'Demo data restored', description: 'All Zyra Flex ERP records reset to defaults.' });
  }, [pushToast]);

  return (
    <ErpContext.Provider
      value={{
        state,
        activePage,
        setActivePage,
        quickCreateTarget,
        setQuickCreateTarget,
        toasts,
        pushToast,
        dismissToast,
        assistantMessages,
        setAssistantMessages,
        activePermissions,
        canAccessPage,
        addOrder,
        updateOrderStatus,
        deleteOrder,
        addInvoice,
        updateInvoiceStatus,
        deleteInvoice,
        addProduct,
        updateProduct,
        adjustStock,
        deleteProduct,
        addVendor,
        updateVendor,
        deleteVendor,
        addPurchaseOrder,
        updatePurchaseOrderStatus,
        deletePurchaseOrder,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addExpense,
        updateExpenseStatus,
        deleteExpense,
        addEmployee,
        updateEmployee,
        updateEmployeeStatus,
        deleteEmployee,
        runPayroll,
        addNotification,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        addApprovalRequest,
        decideApproval,
        deleteApproval,
        addCalendarEvent,
        updateCalendarEvent,
        deleteCalendarEvent,
        logAudit,
        clearAuditLog,
        getActiveDashboardLayout,
        saveDashboardLayout,
        resetDashboardLayout,
        updateRolePermissions,
        switchDemoRole,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
}

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) {
    throw new Error('useErp must be used inside ErpProvider');
  }
  return ctx;
}
