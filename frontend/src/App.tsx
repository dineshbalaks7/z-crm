import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell, NavRoute } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { EnquiriesPage } from './pages/EnquiriesPage';
import { LeadsPage } from './pages/LeadsPage';
import { CustomersPage } from './pages/CustomersPage';
import { PipelinePage } from './pages/PipelinePage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AdminPage } from './pages/AdminPage';

const ROUTES: NavRoute[] = [
  'dashboard',
  'enquiries',
  'leads',
  'customers',
  'pipeline',
  'follow-ups',
  'quotations',
  'reports',
  'admin',
];

function getInitialRoute(): NavRoute {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '') as NavRoute;
  return ROUTES.includes(path) ? path : 'dashboard';
}

function AuthenticatedApp() {
  const { user, loading } = useAuth();
  const [route, setRoute] = useState<NavRoute>(getInitialRoute);

  useEffect(() => {
    const onPop = () => setRoute(getInitialRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (next: NavRoute) => {
    setRoute(next);
    window.history.pushState({}, '', next === 'dashboard' ? '/' : `/${next}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="glass-panel rounded-2xl px-6 py-4 text-sm text-[var(--text-secondary)]">
          Loading Z-CRM…
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const pageMap: Record<NavRoute, React.ReactNode> = {
    dashboard: <DashboardPage />,
    enquiries: <EnquiriesPage />,
    leads: <LeadsPage />,
    customers: <CustomersPage />,
    pipeline: <PipelinePage />,
    'follow-ups': <FollowUpsPage />,
    quotations: <QuotationsPage />,
    reports: <ReportsPage />,
    admin: <AdminPage />,
  };

  return (
    <AppShell route={route} onNavigate={navigate}>
      {pageMap[route]}
    </AppShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
