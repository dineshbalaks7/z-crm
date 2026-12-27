import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Calendar } from 'lucide-react';
import { apiRequest, formatCurrency, formatDate, User } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Button, Field, Input, Modal, Select } from '../components/ui/Glass';

const STAGES = [
  { id: 'New', label: 'New', accent: 'border-t-sky-500' },
  { id: 'Qualified', label: 'Qualified', accent: 'border-t-teal-500' },
  { id: 'Proposal', label: 'Proposal', accent: 'border-t-indigo-500' },
  { id: 'Negotiation', label: 'Negotiation', accent: 'border-t-amber-500' },
  { id: 'Won', label: 'Won', accent: 'border-t-emerald-500' },
  { id: 'Lost', label: 'Lost', accent: 'border-t-rose-500' },
];

export function PipelinePage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    stage: 'New',
    expected_revenue: '25000',
    expected_close_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    assigned_to_id: '',
  });

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/api/opportunities');
      setItems(Array.isArray(res) ? res : res.items || []);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
    apiRequest<User[]>('/api/users').then(setUsers).catch(() => {});
  }, [load]);

  const moveStage = async (oppId: string, stage: string) => {
    setItems((prev) => prev.map((o) => (o.id === oppId ? { ...o, stage } : o)));
    try {
      await apiRequest(`/api/opportunities/${oppId}/stage?stage=${encodeURIComponent(stage)}`, {
        method: 'PATCH',
      });
      showToast(`Moved deal to ${stage}`);
    } catch (err: any) {
      showToast(err.message, 'error');
      load();
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          expected_revenue: Number(form.expected_revenue || 0),
          assigned_to_id: form.assigned_to_id || null,
        }),
      });
      showToast('Opportunity created');
      setModalOpen(false);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const execOpts = [{ value: '', label: 'Unassigned' }, ...users.map((u) => ({ value: String(u.id), label: u.full_name }))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Sales Pipeline</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Drag deals across stages to update pipeline forecasts.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)} data-testid="pipeline-create">
          <Plus className="w-4 h-4" /> New Opportunity
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3.5 items-start">
        {STAGES.map((stage) => {
          const deals = items.filter((i) => i.stage === stage.id);
          const sum = deals.reduce((acc, d) => acc + Number(d.expected_revenue || 0), 0);
          return (
            <div
              key={stage.id}
              data-testid={`stage-${stage.id}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggingId !== null) {
                  moveStage(draggingId, stage.id);
                  setDraggingId(null);
                }
              }}
              className={`glass-panel rounded-2xl p-3 border-t-2 ${stage.accent} min-h-[420px] flex flex-col gap-2.5`}
            >
              <div className="flex items-center justify-between px-1">
                <div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{stage.label}</div>
                  <div className="text-[11px] text-[var(--text-muted)] tabular-nums">{formatCurrency(sum)}</div>
                </div>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                  {deals.length}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {deals.map((deal) => (
                  <div
                    key={deal.id}
                    draggable
                    onDragStart={() => setDraggingId(deal.id)}
                    onDragEnd={() => setDraggingId(null)}
                    className="glass-card rounded-xl p-3 cursor-grab active:cursor-grabbing hover:bg-[var(--glass-bg-hover)] transition-colors space-y-2"
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                      {deal.title}
                    </div>
                    <div className="text-xs font-semibold text-[var(--accent)] tabular-nums">
                      {formatCurrency(deal.expected_revenue)}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                      <Calendar className="w-3 h-3" />
                      <span>{formatDate(deal.expected_close_date)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} title="New Opportunity" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Deal title" htmlFor="opp-title">
            <Input id="opp-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Stage" htmlFor="opp-stage">
              <Select
                id="opp-stage"
                value={form.stage}
                onChange={(v) => setForm({ ...form, stage: v })}
                options={STAGES.map((s) => ({ value: s.id, label: s.label }))}
              />
            </Field>
            <Field label="Expected revenue ($)" htmlFor="opp-rev">
              <Input
                id="opp-rev"
                type="number"
                min="0"
                value={form.expected_revenue}
                onChange={(e) => setForm({ ...form, expected_revenue: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Close date" htmlFor="opp-close">
              <Input
                id="opp-close"
                type="date"
                value={form.expected_close_date}
                onChange={(e) => setForm({ ...form, expected_close_date: e.target.value })}
              />
            </Field>
            <Field label="Owner" htmlFor="opp-owner">
              <Select id="opp-owner" value={form.assigned_to_id} onChange={(v) => setForm({ ...form, assigned_to_id: v })} options={execOpts} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Opportunity</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
