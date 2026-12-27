import React, { useEffect, useState, useCallback } from 'react';
import { Plus, CheckCircle2, Trash2, List, CalendarDays, Download } from 'lucide-react';
import { apiRequest, downloadFile, formatDateTime, toQuery, User } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Button, EmptyState, Field, Input, Modal, Select, StatusBadge, Textarea } from '../components/ui/Glass';

export function FollowUpsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [bucket, setBucket] = useState('all');
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    activity_type: 'Call',
    due_at: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    assigned_to_id: '',
    notes: '',
  });

  const load = useCallback(async () => {
    try {
      const res = await apiRequest(`/api/follow-ups${toQuery({ bucket: bucket || 'all' })}`);
      setItems(Array.isArray(res) ? res : res.items || []);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [bucket, showToast]);

  useEffect(() => {
    load();
    apiRequest<User[]>('/api/users').then(setUsers).catch(() => {});
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/follow-ups', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          due_at: new Date(form.due_at).toISOString(),
          assigned_to_id: form.assigned_to_id || null,
        }),
      });
      showToast('Follow-up scheduled');
      setModalOpen(false);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const markComplete = async (id: string) => {
    try {
      await apiRequest(`/api/follow-ups/${id}/status?status=Completed`, {
        method: 'PATCH',
      });
      showToast('Marked as completed');
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/follow-ups/${id}`, { method: 'DELETE' });
      showToast('Follow-up deleted');
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const execOpts = [{ value: '', label: 'Unassigned' }, ...users.map((u) => ({ value: String(u.id), label: u.full_name }))];
  const userName = (id?: number | null) => users.find((u) => u.id === id)?.full_name || 'Unassigned';

  const groupedByDay = items.reduce<Record<string, any[]>>((acc, item) => {
    const day = (item.due_at || '').slice(0, 10) || 'Unscheduled';
    (acc[day] = acc[day] || []).push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Follow-ups</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">Calls, meetings, and scheduled reminders.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => downloadFile('/api/reports/export?report_type=overdue_follow_ups&fmt=xlsx', 'overdue_follow_ups.xlsx').catch((e) => showToast(e.message, 'error'))}
          >
            <Download className="w-4 h-4" /> Export Overdue
          </Button>
          <Button onClick={() => setModalOpen(true)} data-testid="followups-create">
            <Plus className="w-4 h-4" /> Schedule
          </Button>
        </div>
      </div>

      <div className="glass-panel relative z-20 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="w-48">
          <Select
            ariaLabel="Filter follow-up bucket"
            testId="followups-bucket"
            value={bucket}
            onChange={setBucket}
            options={[
              { value: 'all', label: 'All follow-ups' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'completed', label: 'Completed' },
            ]}
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)]">
          <button
            type="button"
            onClick={() => setView('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              view === 'list' ? 'glass-card text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <List className="w-3.5 h-3.5" /> List
          </button>
          <button
            type="button"
            onClick={() => setView('calendar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              view === 'calendar' ? 'glass-card text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" /> Calendar
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="glass-panel rounded-2xl">
          <EmptyState title="No follow-ups found" description="Schedule a call or meeting to stay on top of leads." />
        </div>
      ) : view === 'list' ? (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--surface-subtle)]">
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((f) => {
                  const isOverdue = f.status !== 'Completed' && new Date(f.due_at).getTime() < Date.now();
                  return (
                    <tr key={f.id} className="border-t border-[var(--glass-border)] hover:bg-[var(--surface-row-hover)]">
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{f.title}</td>
                      <td className="px-4 py-3 text-xs capitalize text-[var(--text-secondary)]">{f.activity_type}</td>
                      <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{formatDateTime(f.due_at)}</td>
                      <td className="px-4 py-3"><StatusBadge value={isOverdue ? 'overdue' : f.status} /></td>
                      <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{userName(f.assigned_to_id)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {f.status !== 'Completed' && (
                            <button
                              type="button"
                              aria-label={`Complete follow-up ${f.title}`}
                              onClick={() => markComplete(f.id)}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Delete follow-up ${f.title}`}
                            onClick={() => handleDelete(f.id)}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {Object.entries(groupedByDay)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([day, list]) => (
              <div key={day} className="glass-panel rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-semibold text-[var(--accent)]">{day}</div>
                {list.map((f) => (
                  <div key={f.id} className="glass-card rounded-xl p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--text-primary)] truncate">{f.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{userName(f.assigned_to_id)}</div>
                    </div>
                    <StatusBadge value={f.status} />
                  </div>
                ))}
              </div>
            ))}
        </div>
      )}

      <Modal open={modalOpen} title="Schedule Follow-up" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Title" htmlFor="fu-subject">
            <Input id="fu-subject" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Activity type" htmlFor="fu-type">
              <Select
                id="fu-type"
                value={form.activity_type}
                onChange={(v) => setForm({ ...form, activity_type: v })}
                options={[
                  { value: 'call', label: 'Call' },
                  { value: 'meeting', label: 'Meeting' },
                  { value: 'email', label: 'Email' },
                  { value: 'demo', label: 'Product Demo' },
                ]}
              />
            </Field>
            <Field label="Due date & time" htmlFor="fu-due">
              <Input id="fu-due" type="datetime-local" required value={form.due_at} onChange={(e) => setForm({ ...form, due_at: e.target.value })} />
            </Field>
          </div>
          <Field label="Assigned executive" htmlFor="fu-assignee">
            <Select id="fu-assignee" value={form.assigned_to_id} onChange={(v) => setForm({ ...form, assigned_to_id: v })} options={execOpts} />
          </Field>
          <Field label="Notes" htmlFor="fu-notes">
            <Textarea id="fu-notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Schedule</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
