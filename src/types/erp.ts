export type PageId =
  | 'dashboard'
  | 'orders'
  | 'invoices'
  | 'inventory'
  | 'procurement'
  | 'customers'
  | 'finance'
  | 'hr'
  | 'analytics'
  | 'reports'
  | 'approvals'
  | 'calendar'
  | 'notifications'
  | 'activity'
  | 'assistant'
  | 'settings';

export type OrderStatus = 'Completed' | 'Processing' | 'Pending' | 'Cancelled';
export type InvoiceStatus = 'Paid' | 'Sent' | 'Overdue' | 'Draft';
export type PurchaseOrderStatus = 'Received' | 'Approved' | 'Ordered' | 'Draft';
export type ExpenseStatus = 'Approved' | 'Pending' | 'Rejected';
export type EmployeeStatus = 'Active' | 'On Leave' | 'Remote';
export type CustomerSegment = 'Enterprise' | 'Mid-Market' | 'Growth';

export type UserRole =
  | 'Admin'
  | 'HR Manager'
  | 'Sales Manager'
  | 'Inventory Manager'
  | 'Finance Manager'
  | 'Employee';

export type AccentColorId = 'cobalt' | 'emerald' | 'indigo' | 'teal' | 'graphite';

export type DateFormatOption = 'MMM D, YYYY' | 'YYYY-MM-DD' | 'DD/MM/YYYY';

export type LanguageOption = 'English (US)' | 'English (UK)' | 'Deutsch' | 'Français';

export interface LineItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

export interface SalesOrder {
  id: string;
  customerId: string;
  customerName: string;
  date: string;
  expectedDelivery: string;
  status: OrderStatus;
  items: LineItem[];
  subtotal: number;
  tax: number;
  total: number;
  paymentMethod: 'Wire Transfer' | 'Corporate Card' | 'ACH' | 'Net 30';
  notes?: string;
}

export interface Invoice {
  id: string;
  orderId?: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  items: LineItem[];
  subtotal: number;
  taxRate: number;
  tax: number;
  total: number;
  amountPaid: number;
  notes?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  description: string;
  unitPrice: number;
  costPrice: number;
  stock: number;
  reorderLevel: number;
  warehouse: string;
  supplierId: string;
  supplierName: string;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
  lastUpdated: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  delta: number;
  newStock: number;
  reason: string;
  date: string;
  user: string;
}

export interface Vendor {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  category: string;
  leadTimeDays: number;
  paymentTerms: string;
  rating: number;
  totalSpend: number;
  location: string;
  status: 'Active' | 'Preferred' | 'Inactive';
}

export interface PurchaseOrder {
  id: string;
  vendorId: string;
  vendorName: string;
  date: string;
  expectedDate: string;
  status: PurchaseOrderStatus;
  items: {
    productId: string;
    productName: string;
    sku: string;
    quantity: number;
    unitCost: number;
  }[];
  total: number;
  notes?: string;
}

export interface Customer {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  company: string;
  segment: CustomerSegment;
  city: string;
  country: string;
  totalSpent: number;
  openBalance: number;
  ordersCount: number;
  joinedDate: string;
  lastOrderDate: string;
  status: 'Active' | 'At Risk' | 'Inactive';
}

export interface Expense {
  id: string;
  date: string;
  category:
    | 'Payroll'
    | 'Cloud & Software'
    | 'Logistics'
    | 'Facilities'
    | 'Marketing'
    | 'Equipment'
    | 'Travel'
    | 'Legal & Tax';
  vendor: string;
  description: string;
  amount: number;
  paymentMethod: 'Corporate Card' | 'ACH' | 'Wire Transfer';
  reference: string;
  status: ExpenseStatus;
  submittedBy: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  department: 'Executive' | 'Finance' | 'Operations' | 'Sales' | 'Supply Chain' | 'Engineering' | 'HR';
  email: string;
  phone: string;
  location: string;
  salary: number;
  startDate: string;
  status: EmployeeStatus;
  avatarUrl?: string;
  manager?: string;
}

export type NotificationPriority = 'High' | 'Medium' | 'Low';
export type NotificationCategory = 'Inventory' | 'Finance' | 'HR' | 'Procurement' | 'Sales' | 'System';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  timestamp: string;
  read: boolean;
  targetPage: PageId;
}

export type ApprovalType = 'Leave Request' | 'Purchase Request' | 'Payment Approval' | 'Expense Claim';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface ApprovalHistoryItem {
  id: string;
  action: string;
  by: string;
  role: UserRole;
  timestamp: string;
  comment?: string;
}

export interface ApprovalRequest {
  id: string;
  type: ApprovalType;
  title: string;
  requester: string;
  department: string;
  amount?: number;
  dateRange?: string;
  submittedDate: string;
  priority: NotificationPriority;
  status: ApprovalStatus;
  details: string;
  targetPage: PageId;
  comments?: string;
  history: ApprovalHistoryItem[];
}

export type CalendarCategory = 'Leave' | 'Meeting' | 'Payment' | 'Purchase' | 'Event';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  time?: string;
  category: CalendarCategory;
  description?: string;
  reminder?: boolean;
  targetPage?: PageId;
}

export type AuditCategory =
  | 'Sales'
  | 'Invoices'
  | 'Inventory'
  | 'Procurement'
  | 'Customers'
  | 'Finance'
  | 'HR'
  | 'Approvals'
  | 'Calendar'
  | 'Dashboard'
  | 'Settings';

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  category: AuditCategory;
  user: string;
  role: UserRole;
  recordId?: string;
  details?: string;
}

export type WidgetSize = 'sm' | 'md' | 'lg' | 'full';
export type DashboardLayoutMode = 'grid' | 'two-col' | 'three-col';

export type DashboardWidgetId =
  | 'kpi-revenue'
  | 'kpi-margin'
  | 'kpi-receivables'
  | 'kpi-inventory'
  | 'kpi-headcount'
  | 'kpi-approvals'
  | 'chart-rev-exp'
  | 'chart-ar-aging'
  | 'chart-sales-orders'
  | 'chart-dept-spend'
  | 'table-recent-invoices'
  | 'list-low-stock'
  | 'list-pending-approvals'
  | 'list-upcoming-events'
  | 'list-team-attendance';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  size: WidgetSize;
  visible: boolean;
}

export interface DashboardLayoutConfig {
  layoutMode: DashboardLayoutMode;
  templateName: string;
  widgets: DashboardWidgetConfig[];
}

export interface RolePermissions {
  pages: Record<PageId, boolean>;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
}

export interface CompanySettings {
  companyName: string;
  legalName: string;
  taxId: string;
  email: string;
  phone: string;
  address: string;
  currency: 'USD' | 'EUR' | 'GBP';
  fiscalYearStart: string;
  invoicePrefix: string;
  orderPrefix: string;
  poPrefix: string;
  defaultTaxRate: number;
  theme: 'light' | 'dark';
  accentColor: AccentColorId;
  sidebarCollapsed: boolean;
  dateFormat: DateFormatOption;
  language: LanguageOption;
  activeUserName: string;
  activeUserTitle: string;
  activeRole: UserRole;
  emailNotifications: boolean;
  lowStockAlerts: boolean;
  overdueReminders: boolean;
  leaveAlerts: boolean;
  purchaseApprovalAlerts: boolean;
}

export interface MonthlyMetric {
  month: string;
  revenue: number;
  prevYearRevenue: number;
  expenses: number;
  profit: number;
  orders: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}

export interface ErpState {
  orders: SalesOrder[];
  invoices: Invoice[];
  products: Product[];
  stockMovements: StockMovement[];
  vendors: Vendor[];
  purchaseOrders: PurchaseOrder[];
  customers: Customer[];
  expenses: Expense[];
  employees: Employee[];
  notifications: AppNotification[];
  approvals: ApprovalRequest[];
  calendarEvents: CalendarEvent[];
  auditLog: AuditEntry[];
  settings: CompanySettings;
  monthlyHistory: MonthlyMetric[];
  dashboardLayoutsByRole: Partial<Record<UserRole, DashboardLayoutConfig>>;
  rolePermissions: Record<UserRole, RolePermissions>;
}
