/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ShieldAlert } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { btnPrimaryClass, btnSecondaryClass } from './components/ui/Primitives';
import { ActivityPage } from './pages/ActivityPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AssistantPage } from './pages/AssistantPage';
import { CalendarPage } from './pages/CalendarPage';
import { CustomersPage } from './pages/CustomersPage';
import { DashboardPage } from './pages/DashboardPage';
import { FinancePage } from './pages/FinancePage';
import { HrPage } from './pages/HrPage';
import { InventoryPage } from './pages/InventoryPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProcurementPage } from './pages/ProcurementPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ErpProvider, useErp } from './store/ErpContext';

function ZyraRouter() {
  const { activePage, canAccessPage, setActivePage, state, switchDemoRole } = useErp();

  if (!canAccessPage(activePage)) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111827]">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h2 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Restricted in {state.settings.activeRole} view
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          The <span className="font-mono capitalize">{activePage}</span> module is hidden for the active demo role.
          Demo role permissions are browser-side previews and not production security.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button type="button" onClick={() => setActivePage('dashboard')} className={btnSecondaryClass}>
            Back to Dashboard
          </button>
          <button type="button" onClick={() => switchDemoRole('Admin')} className={btnPrimaryClass}>
            Switch to Admin
          </button>
        </div>
      </div>
    );
  }

  switch (activePage) {
    case 'dashboard':
      return <DashboardPage />;
    case 'orders':
      return <OrdersPage />;
    case 'invoices':
      return <InvoicesPage />;
    case 'inventory':
      return <InventoryPage />;
    case 'procurement':
      return <ProcurementPage />;
    case 'customers':
      return <CustomersPage />;
    case 'finance':
      return <FinancePage />;
    case 'hr':
      return <HrPage />;
    case 'analytics':
      return <AnalyticsPage />;
    case 'reports':
      return <ReportsPage />;
    case 'approvals':
      return <ApprovalsPage />;
    case 'calendar':
      return <CalendarPage />;
    case 'notifications':
      return <NotificationsPage />;
    case 'activity':
      return <ActivityPage />;
    case 'assistant':
      return <AssistantPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}

export default function App() {
  return (
    <ErpProvider>
      <AppShell>
        <ZyraRouter />
      </AppShell>
    </ErpProvider>
  );
}
