import React, { useState } from 'react';
import {
  LayoutDashboard,
  MessageSquareText,
  Sparkles,
  Users,
  Kanban,
  CalendarClock,
  FileText,
  BarChart3,
  Shield,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from './ui/Glass';

export type NavRoute =
  | 'dashboard'
  | 'enquiries'
  | 'leads'
  | 'customers'
  | 'pipeline'
  | 'follow-ups'
  | 'quotations'
  | 'reports'
  | 'admin';

const NAV_ITEMS: { id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }>; color: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-teal-600 dark:text-teal-400' },
  { id: 'enquiries', label: 'Enquiries', icon: MessageSquareText, color: 'text-amber-600 dark:text-amber-400' },
  { id: 'leads', label: 'Leads', icon: Sparkles, color: 'text-sky-600 dark:text-sky-400' },
  { id: 'customers', label: 'Customers', icon: Users, color: 'text-emerald-600 dark:text-emerald-400' },
  { id: 'pipeline', label: 'Sales Pipeline', icon: Kanban, color: 'text-indigo-600 dark:text-indigo-400' },
  { id: 'follow-ups', label: 'Follow-ups', icon: CalendarClock, color: 'text-orange-600 dark:text-orange-400' },
  { id: 'quotations', label: 'Quotations', icon: FileText, color: 'text-cyan-600 dark:text-cyan-400' },
  { id: 'reports', label: 'Reports', icon: BarChart3, color: 'text-rose-600 dark:text-rose-400' },
  { id: 'admin', label: 'Administration', icon: Shield, color: 'text-slate-600 dark:text-slate-300' },
];

export function AppShell({
  route,
  onNavigate,
  children,
}: {
  route: NavRoute;
  onNavigate: (r: NavRoute) => void;
  children: React.ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems =
    user?.role === 'sales_executive'
      ? NAV_ITEMS.filter((i) => i.id !== 'admin')
      : NAV_ITEMS;

  const currentLabel = NAV_ITEMS.find((i) => i.id === route)?.label || 'Dashboard';

  const SidebarContent = (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center gap-3 px-2 py-2 mb-5">
        <div className="w-9 h-9 rounded-xl bg-[var(--accent)] text-[var(--text-inverted)] flex items-center justify-center font-bold text-sm shadow-sm">
          Z
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">Z-CRM</div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">Meridian Cloud Systems</div>
        </div>
      </div>

      <nav aria-label="Main navigation" className="flex-1 flex flex-col gap-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`nav-${item.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer text-left',
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
              )}
            >
              <Icon className={clsx('w-4 h-4 shrink-0', active ? 'text-[var(--accent)]' : item.color)} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="pt-4 mt-4 border-t border-[var(--glass-border)] space-y-3">
        {user && (
          <div className="px-2">
            <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{user.full_name}</div>
            <div className="text-[11px] text-[var(--text-muted)] truncate mb-1.5">{user.email}</div>
            <StatusBadge value={user.role} />
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="theme-toggle"
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium glass-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
          </button>
          <button
            type="button"
            onClick={logout}
            data-testid="logout-button"
            aria-label="Sign out"
            className="flex items-center justify-center rounded-xl p-2 glass-card text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex p-3 md:p-4 gap-4">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col glass-panel rounded-2xl sticky top-4 h-[calc(100vh-2rem)]">
        {SidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/40 backdrop-blur-sm flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-68 max-w-[82vw] h-full glass-panel-strong flex flex-col">
            <div className="flex justify-end px-4 pt-3">
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{SidebarContent}</div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <header className="lg:hidden glass-panel rounded-2xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="p-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold">{currentLabel}</span>
          </div>
          <div className="w-7 h-7 rounded-lg bg-[var(--accent)] text-[var(--text-inverted)] flex items-center justify-center font-bold text-xs">
            Z
          </div>
        </header>

        <main className="flex-1 min-w-0" data-testid={`page-${route}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
