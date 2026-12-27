import React, { useEffect, useState } from 'react';
import {
  Users,
  MessageSquareText,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  CalendarClock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { apiRequest, formatCurrency, formatDateTime, toQuery } from '../lib/api';
import { Select, StatusBadge } from '../components/ui/Glass';

export function DashboardPage() {
  const [days, setDays] = useState('180');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest(`/api/dashboard/summary${toQuery({ days })}`)
      .then((res) => {
        if (active) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [days]);

  const kpis = data || {};
  const cards = [
    { label: 'Total Customers', value: kpis.total_customers ?? '—', icon: Users, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Total Leads', value: kpis.total_leads ?? '—', icon: Sparkles, color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-500/10' },
    { label: 'Pending Enquiries', value: kpis.pending_enquiries ?? '—', icon: MessageSquareText, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500/10' },
    { label: 'Won Revenue', value: data ? formatCurrency(kpis.total_revenue) : '—', icon: TrendingUp, color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-500/10' },
    { label: 'Conversion Rate', value: data ? `${kpis.conversion_rate}%` : '—', icon: CalendarClock, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-500/10' },
    { label: 'Overdue Follow-ups', value: kpis.overdue_follow_ups ?? '—', icon: AlertTriangle, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-500/10' },
  ];

  return (
    <div className="space-y-5">
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">Dashboard</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Live overview of Meridian Cloud Systems pipeline and operations.
          </p>
        </div>
        <div className="w-44">
          <Select
            id="dashboard-range"
            ariaLabel="Date range"
            value={days}
            onChange={setDays}
            options={[
              { value: '30', label: 'Last 30 days' },
              { value: '90', label: 'Last 90 days' },
              { value: '180', label: 'Last 6 months' },
              { value: '365', label: 'Last 12 months' },
            ]}
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="glass-card rounded-2xl p-4 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="glass-card rounded-2xl p-4 flex flex-col gap-3">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${c.bg}`}>
                <Icon className={`w-4 h-4 ${c.color}`} />
              </div>
              <div>
                <div className="text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                  {loading ? <span className="inline-block h-5 w-14 rounded bg-[var(--surface-subtle)] animate-pulse" /> : c.value}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{c.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-1">Sales Pipeline by Stage</h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">Expected revenue across active deal stages</p>
          <div className="h-64">
            {data?.pipeline_stages ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.pipeline_stages}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="stage" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    formatter={(v: any) => formatCurrency(Number(v))}
                    contentStyle={{
                      background: 'var(--glass-bg-strong)',
                      border: '1px solid var(--glass-border-strong)',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="revenue" fill="#0f766e" radius={[8, 8, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full rounded-xl bg-[var(--surface-subtle)] animate-pulse" />
            )}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-1">Monthly Revenue Trend</h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">Accepted quotations and won opportunity value</p>
          <div className="h-64">
            {data?.revenue_series ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.revenue_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    formatter={(v: any) => formatCurrency(Number(v))}
                    contentStyle={{
                      background: 'var(--glass-bg-strong)',
                      border: '1px solid var(--glass-border-strong)',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#0284c7"
                    fill="rgba(2,132,199,0.18)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full rounded-xl bg-[var(--surface-subtle)] animate-pulse" />
            )}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Upcoming Follow-ups</h2>
          <div className="space-y-2.5">
            {(data?.upcoming_follow_ups || []).length === 0 && (
              <p className="text-xs text-[var(--text-muted)]">No upcoming follow-ups scheduled.</p>
            )}
            {(data?.upcoming_follow_ups || []).map((f: any) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 bg-[var(--surface-subtle)]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">{f.title}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">{formatDateTime(f.due_at)}</div>
                </div>
                <StatusBadge value={f.activity_type} />
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Recent Activities</h2>
          <div className="space-y-2.5">
            {(data?.recent_activities || []).length === 0 && (
              <p className="text-xs text-[var(--text-muted)]">No recent activities logged.</p>
            )}
            {(data?.recent_activities || []).map((a: any) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 bg-[var(--surface-subtle)]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {a.action} · {a.entity_type}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">{a.details || '—'}</div>
                </div>
                <span className="text-[10px] text-[var(--text-muted)] shrink-0">{formatDateTime(a.created_at)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
