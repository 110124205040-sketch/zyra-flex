import type {
  AccentColorId,
  DashboardLayoutConfig,
  DashboardWidgetId,
  PageId,
  RolePermissions,
  UserRole,
  WidgetSize,
} from '../types/erp';

export const ACCENT_PRESETS: Record<
  AccentColorId,
  { label: string; hex: string; hover: string; soft: string }
> = {
  cobalt: { label: 'Cobalt Blue', hex: '#1d4ed8', hover: '#1e40af', soft: 'rgba(29, 78, 216, 0.10)' },
  emerald: { label: 'Enterprise Emerald', hex: '#047857', hover: '#065f46', soft: 'rgba(4, 120, 87, 0.10)' },
  indigo: { label: 'Royal Indigo', hex: '#4338ca', hover: '#3730a3', soft: 'rgba(67, 56, 202, 0.10)' },
  teal: { label: 'Steel Teal', hex: '#0f766e', hover: '#115e59', soft: 'rgba(15, 118, 110, 0.10)' },
  graphite: { label: 'Executive Slate', hex: '#334155', hover: '#1e293b', soft: 'rgba(51, 65, 85, 0.12)' },
};

export interface WidgetDefinition {
  id: DashboardWidgetId;
  title: string;
  description: string;
  category: 'KPI' | 'Charts' | 'Operations' | 'Finance' | 'HR';
  defaultSize: WidgetSize;
}

export const WIDGET_LIBRARY: WidgetDefinition[] = [
  { id: 'kpi-revenue', title: 'Monthly Revenue', description: 'Current month revenue with YoY/MoM delta.', category: 'KPI', defaultSize: 'sm' },
  { id: 'kpi-margin', title: 'Net Operating Margin', description: 'YTD operating profit margin percentage.', category: 'KPI', defaultSize: 'sm' },
  { id: 'kpi-receivables', title: 'Outstanding Receivables', description: 'Open and overdue invoice totals.', category: 'KPI', defaultSize: 'sm' },
  { id: 'kpi-inventory', title: 'Inventory Valuation', description: 'Warehouse stock cost value and low-stock count.', category: 'KPI', defaultSize: 'sm' },
  { id: 'kpi-headcount', title: 'Active Headcount', description: 'Employees present today and on leave.', category: 'KPI', defaultSize: 'sm' },
  { id: 'kpi-approvals', title: 'Pending Approvals', description: 'Queue count across leave, PO, and expense requests.', category: 'KPI', defaultSize: 'sm' },
  { id: 'chart-rev-exp', title: 'Revenue vs Expenses Chart', description: 'Interactive monthly area comparison.', category: 'Charts', defaultSize: 'lg' },
  { id: 'chart-ar-aging', title: 'Receivables Breakdown', description: 'Invoice ledger status bar chart.', category: 'Finance', defaultSize: 'md' },
  { id: 'chart-sales-orders', title: 'Sales Order Volume', description: 'Monthly order velocity trend line.', category: 'Charts', defaultSize: 'md' },
  { id: 'chart-dept-spend', title: 'Operating Spend by Category', description: 'Expense distribution across cost centers.', category: 'Finance', defaultSize: 'lg' },
  { id: 'table-recent-invoices', title: 'Recent Invoices', description: 'Latest issued and paid customer invoices.', category: 'Finance', defaultSize: 'lg' },
  { id: 'list-low-stock', title: 'Replenishment Queue', description: 'Low/out-of-stock SKUs with quick reorder.', category: 'Operations', defaultSize: 'md' },
  { id: 'list-pending-approvals', title: 'Approval Queue', description: 'Pending requests with quick jump to Approvals.', category: 'Operations', defaultSize: 'md' },
  { id: 'list-upcoming-events', title: 'Upcoming Calendar Events', description: 'Deadlines, meetings, and scheduled leave.', category: 'Operations', defaultSize: 'md' },
  { id: 'list-team-attendance', title: 'Team Availability', description: 'Snapshot of active, remote, and on-leave staff.', category: 'HR', defaultSize: 'md' },
];

export const DASHBOARD_TEMPLATES: {
  id: string;
  role: UserRole;
  name: string;
  description: string;
  config: DashboardLayoutConfig;
}[] = [
  {
    id: 'admin',
    role: 'Admin',
    name: 'Administrator',
    description: 'Balanced executive view covering revenue, margins, receivables, inventory alerts, and approvals.',
    config: {
      layoutMode: 'grid',
      templateName: 'Administrator',
      widgets: [
        { id: 'kpi-revenue', size: 'sm', visible: true },
        { id: 'kpi-margin', size: 'sm', visible: true },
        { id: 'kpi-receivables', size: 'sm', visible: true },
        { id: 'kpi-inventory', size: 'sm', visible: true },
        { id: 'chart-rev-exp', size: 'lg', visible: true },
        { id: 'chart-ar-aging', size: 'md', visible: true },
        { id: 'table-recent-invoices', size: 'lg', visible: true },
        { id: 'list-low-stock', size: 'md', visible: true },
        { id: 'list-pending-approvals', size: 'md', visible: true },
        { id: 'list-upcoming-events', size: 'md', visible: true },
      ],
    },
  },
  {
    id: 'hr',
    role: 'HR Manager',
    name: 'HR Manager',
    description: 'Focused on team attendance, leave approvals, upcoming schedule, and payroll readiness.',
    config: {
      layoutMode: 'grid',
      templateName: 'HR Manager',
      widgets: [
        { id: 'kpi-headcount', size: 'sm', visible: true },
        { id: 'kpi-approvals', size: 'sm', visible: true },
        { id: 'kpi-margin', size: 'sm', visible: true },
        { id: 'kpi-revenue', size: 'sm', visible: true },
        { id: 'list-team-attendance', size: 'lg', visible: true },
        { id: 'list-pending-approvals', size: 'md', visible: true },
        { id: 'list-upcoming-events', size: 'full', visible: true },
      ],
    },
  },
  {
    id: 'sales',
    role: 'Sales Manager',
    name: 'Sales Manager',
    description: 'Highlights revenue velocity, order trends, open receivables, and latest customer invoices.',
    config: {
      layoutMode: 'grid',
      templateName: 'Sales Manager',
      widgets: [
        { id: 'kpi-revenue', size: 'sm', visible: true },
        { id: 'kpi-receivables', size: 'sm', visible: true },
        { id: 'kpi-margin', size: 'sm', visible: true },
        { id: 'kpi-approvals', size: 'sm', visible: true },
        { id: 'chart-sales-orders', size: 'lg', visible: true },
        { id: 'chart-ar-aging', size: 'md', visible: true },
        { id: 'table-recent-invoices', size: 'full', visible: true },
      ],
    },
  },
  {
    id: 'inventory',
    role: 'Inventory Manager',
    name: 'Inventory Manager',
    description: 'Stock valuation, replenishment alerts, pending purchase approvals, and delivery calendar.',
    config: {
      layoutMode: 'two-col',
      templateName: 'Inventory Manager',
      widgets: [
        { id: 'kpi-inventory', size: 'md', visible: true },
        { id: 'kpi-approvals', size: 'md', visible: true },
        { id: 'list-low-stock', size: 'full', visible: true },
        { id: 'list-pending-approvals', size: 'md', visible: true },
        { id: 'list-upcoming-events', size: 'md', visible: true },
      ],
    },
  },
  {
    id: 'finance',
    role: 'Finance Manager',
    name: 'Finance Manager',
    description: 'Revenue vs expenses, AR aging breakdown, spend categories, and pending payment approvals.',
    config: {
      layoutMode: 'grid',
      templateName: 'Finance Manager',
      widgets: [
        { id: 'kpi-revenue', size: 'sm', visible: true },
        { id: 'kpi-margin', size: 'sm', visible: true },
        { id: 'kpi-receivables', size: 'sm', visible: true },
        { id: 'kpi-approvals', size: 'sm', visible: true },
        { id: 'chart-rev-exp', size: 'lg', visible: true },
        { id: 'chart-ar-aging', size: 'md', visible: true },
        { id: 'chart-dept-spend', size: 'lg', visible: true },
        { id: 'list-pending-approvals', size: 'md', visible: true },
        { id: 'table-recent-invoices', size: 'full', visible: true },
      ],
    },
  },
];

const ALL_PAGES: PageId[] = [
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
];

function buildPageMap(allowed: PageId[]): Record<PageId, boolean> {
  const map = {} as Record<PageId, boolean>;
  for (const p of ALL_PAGES) {
    map[p] = allowed.includes(p);
  }
  return map;
}

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  Admin: {
    pages: buildPageMap(ALL_PAGES),
    canCreate: true,
    canEdit: true,
    canDelete: true,
    canApprove: true,
    canExport: true,
  },
  'HR Manager': {
    pages: buildPageMap(['dashboard', 'hr', 'approvals', 'calendar', 'notifications', 'reports', 'activity', 'assistant', 'settings']),
    canCreate: true,
    canEdit: true,
    canDelete: false,
    canApprove: true,
    canExport: true,
  },
  'Sales Manager': {
    pages: buildPageMap(['dashboard', 'orders', 'invoices', 'customers', 'analytics', 'reports', 'calendar', 'notifications', 'activity', 'assistant', 'settings']),
    canCreate: true,
    canEdit: true,
    canDelete: false,
    canApprove: false,
    canExport: true,
  },
  'Inventory Manager': {
    pages: buildPageMap(['dashboard', 'inventory', 'procurement', 'approvals', 'calendar', 'notifications', 'reports', 'activity', 'assistant', 'settings']),
    canCreate: true,
    canEdit: true,
    canDelete: false,
    canApprove: false,
    canExport: true,
  },
  'Finance Manager': {
    pages: buildPageMap(['dashboard', 'invoices', 'finance', 'analytics', 'reports', 'approvals', 'calendar', 'notifications', 'activity', 'assistant', 'settings']),
    canCreate: true,
    canEdit: true,
    canDelete: false,
    canApprove: true,
    canExport: true,
  },
  Employee: {
    pages: buildPageMap(['dashboard', 'calendar', 'notifications', 'approvals', 'assistant', 'settings']),
    canCreate: true,
    canEdit: false,
    canDelete: false,
    canApprove: false,
    canExport: false,
  },
};

export function getDefaultLayoutForRole(role: UserRole): DashboardLayoutConfig {
  const match = DASHBOARD_TEMPLATES.find((t) => t.role === role) || DASHBOARD_TEMPLATES[0];
  return JSON.parse(JSON.stringify(match.config)) as DashboardLayoutConfig;
}
