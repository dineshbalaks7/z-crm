import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, ArrowRightLeft, Copy, Pencil, Trash2 } from 'lucide-react';
import { apiRequest, formatCurrency, formatDate, toQuery, User } from '../lib/api';
import { useToast } from '../context/ToastContext';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  SkeletonRows,
  StatusBadge,
} from '../components/ui/Glass';

const LEAD_STATUS = [
  { value: '', label: 'All statuses' },
  { value: 'New', label: 'New' },
  { value: 'Contacted', label: 'Contacted' },
  { value: 'Qualified', label: 'Qualified' },
  { value: 'Converted', label: 'Converted' },
  { value: 'Lost', label: 'Lost' },
];

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  company: '',
  source: 'Website',
  estimated_value: '0',
  status: 'New',
  assigned_to_id: '',
  notes: '',
};

export function LeadsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [staleOnly, setStaleOnly] = useState(false);

  const [duplicatesOpen, setDuplicatesOpen] = useState(false);
  const [duplicates, setDuplicates] = useState<any[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  useEffect(() => {
    apiRequest<User[]>('/api/users').then(setUsers).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(
        `/api/leads${toQuery({
          q: search,
          status,
          stale_days: staleOnly ? 7 : undefined,
          page,
          page_size: 15,
        })}`
      );
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, status, staleOnly, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const loadDuplicates = async () => {
    try {
      const res = await apiRequest('/api/leads/duplicates');
      const items = res.items || [];
      const grouped = Object.values(
        items.reduce((acc: any, l: any) => {
          const email = (l.email || '').toLowerCase();
          if (!acc[email]) acc[email] = { email, count: 0, leads: [] };
          acc[email].count += 1;
          acc[email].leads.push(l);
          return acc;
        }, {})
      );
      setDuplicates(grouped);
      setDuplicatesOpen(true);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      estimated_value: Number(form.estimated_value || 0),
      assigned_to_id: form.assigned_to_id || null,
    };
    try {
      if (editing) {
        await apiRequest(`/api/leads/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Lead updated');
      } else {
        await apiRequest('/api/leads', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Lead created');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleConvert = async (lead: any) => {
    try {
      await apiRequest(`/api/leads/${lead.id}/convert`, { method: 'POST' });
      showToast(`${lead.name} converted to customer`);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/leads/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Lead deleted');
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 15));
  const execOpts = [{ value: '', label: 'Unassigned' }, ...users.map((u) => ({ value: String(u.id), label: u.full_name }))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Leads</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{total} total leads</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={loadDuplicates} data-testid="leads-detect-duplicates">
            <Copy className="w-4 h-4" /> Find Duplicates
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setForm(EMPTY_FORM);
              setModalOpen(true);
            }}
            data-testid="leads-create"
          >
            <Plus className="w-4 h-4" /> New Lead
          </Button>
        </div>
      </div>

      <div className="glass-panel relative z-20 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            id="leads-search"
            placeholder="Search name, email, company…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <div className="w-44">
          <Select
            ariaLabel="Filter lead status"
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={LEAD_STATUS}
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none px-2">
          <input
            type="checkbox"
            checked={staleOnly}
            data-testid="leads-filter-stale"
            onChange={(e) => {
              setStaleOnly(e.target.checked);
              setPage(1);
            }}
            className="accent-[var(--accent)]"
          />
          Not contacted in 7+ days
        </label>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="leads-table">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--surface-subtle)]">
                <th className="px-4 py-3">Lead</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Value</th>
                <th className="px-4 py-3">Last Contacted</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={6} cols={7} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState title="No leads found" description="Try another filter or create a new lead." />
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="border-t border-[var(--glass-border)] hover:bg-[var(--surface-row-hover)]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--text-primary)]">{row.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{row.email}</div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{row.company || '—'}</td>
                    <td className="px-4 py-3 text-xs capitalize text-[var(--text-secondary)]">{row.source}</td>
                    <td className="px-4 py-3"><StatusBadge value={row.status} /></td>
                    <td className="px-4 py-3 tabular-nums">{formatCurrency(row.estimated_value)}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{formatDate(row.last_contacted_at)}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{formatDate(row.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {row.status.toLowerCase() !== 'converted' && (
                          <button
                            type="button"
                            title="Convert to customer"
                            aria-label={`Convert lead ${row.name} to customer`}
                            onClick={() => handleConvert(row)}
                            className="p-1.5 rounded-lg text-teal-600 dark:text-teal-400 hover:bg-[var(--accent-soft)] cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Edit lead ${row.name}`}
                          onClick={() => {
                            setEditing(row);
                            setForm({
                              name: row.name || '',
                              email: row.email || '',
                              phone: row.phone || '',
                              company: row.company || '',
                              source: row.source || 'website',
                              estimated_value: String(row.estimated_value ?? 0),
                              status: row.status || 'new',
                              assigned_to_id: row.assigned_to_id ? String(row.assigned_to_id) : '',
                              notes: row.notes || '',
                            });
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete lead ${row.name}`}
                          onClick={() => setDeleteTarget(row)}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--glass-border)] text-xs text-[var(--text-muted)]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </div>

      <Modal open={modalOpen} title={editing ? 'Edit Lead' : 'New Lead'} onClose={() => setModalOpen(false)} wide>
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Name" htmlFor="lead-name">
            <Input id="lead-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Email" htmlFor="lead-email">
            <Input id="lead-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="lead-phone">
            <Input id="lead-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Company" htmlFor="lead-company">
            <Input id="lead-company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </Field>
          <Field label="Status" htmlFor="lead-status">
            <Select id="lead-status" value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={LEAD_STATUS.filter((o) => o.value !== '')} />
          </Field>
          <Field label="Estimated value ($)" htmlFor="lead-value">
            <Input id="lead-value" type="number" min="0" value={form.estimated_value} onChange={(e) => setForm({ ...form, estimated_value: e.target.value })} />
          </Field>
          <Field label="Assigned executive" htmlFor="lead-assignee">
            <Select id="lead-assignee" value={form.assigned_to_id} onChange={(v) => setForm({ ...form, assigned_to_id: v })} options={execOpts} />
          </Field>
          <Field label="Source" htmlFor="lead-source">
            <Input id="lead-source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
          </Field>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Create Lead'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={duplicatesOpen} title="Duplicate Lead Detection" onClose={() => setDuplicatesOpen(false)} wide>
        {duplicates.length === 0 ? (
          <EmptyState title="No duplicates found" description="All lead email addresses are currently unique." />
        ) : (
          <div className="space-y-3">
            {duplicates.map((group) => (
              <div key={group.email} className="glass-card rounded-xl p-4">
                <div className="text-xs font-semibold text-[var(--accent)] mb-2">
                  {group.email} ({group.count} records)
                </div>
                <div className="space-y-1.5">
                  {group.leads.map((l: any) => (
                    <div key={l.id} className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>#{l.id} · {l.name} ({l.company || 'No company'})</span>
                      <StatusBadge value={l.status} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete lead?"
        message={`This will permanently remove ${deleteTarget?.name}.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
