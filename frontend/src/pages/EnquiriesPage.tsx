import React, { useEffect, useState, useCallback } from 'react';
import { Download, Plus, Search, Pencil, Trash2, CheckSquare } from 'lucide-react';
import { apiRequest, downloadFile, formatCurrency, formatDate, toQuery, User } from '../lib/api';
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
  Textarea,
} from '../components/ui/Glass';

const STATUS_OPTS = [
  { value: '', label: 'All statuses' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Contacted', label: 'Contacted' },
  { value: 'Qualified', label: 'Qualified' },
  { value: 'Converted', label: 'Converted' },
  { value: 'Closed', label: 'Closed' },
];

const PRIORITY_OPTS = [
  { value: '', label: 'All priorities' },
  { value: 'Low', label: 'Low' },
  { value: 'Medium', label: 'Medium' },
  { value: 'High', label: 'High' },
  { value: 'Urgent', label: 'Urgent' },
];

const EMPTY_FORM = {
  customer_name: '',
  email: '',
  phone: '',
  company: '',
  source: 'Website',
  requirements: '',
  estimated_value: '0',
  status: 'Pending',
  priority: 'Medium',
  assigned_to_id: '',
};

export function EnquiriesPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState('Qualified');
  const [bulkAssignee, setBulkAssignee] = useState('');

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
        `/api/enquiries${toQuery({
          q: search,
          status,
          priority,
          unassigned_only: unassignedOnly ? 'true' : undefined,
          page,
          page_size: pageSize,
        })}`
      );
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, status, priority, unassignedOnly, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    setForm({
      customer_name: row.customer_name || '',
      email: row.email || '',
      phone: row.phone || '',
      company: row.company || '',
      source: row.source || 'website',
      requirements: row.requirements || '',
      estimated_value: String(row.estimated_value ?? 0),
      status: row.status || 'pending',
      priority: row.priority || 'medium',
      assigned_to_id: row.assigned_to_id ? String(row.assigned_to_id) : '',
    });
    setModalOpen(true);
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
        await apiRequest(`/api/enquiries/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Enquiry updated');
      } else {
        await apiRequest('/api/enquiries', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Enquiry created');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/enquiries/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Enquiry deleted');
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    try {
      await apiRequest('/api/enquiries/bulk-status', {
        method: 'POST',
        body: JSON.stringify({
          ids: selectedIds,
          status: bulkStatus || undefined,
          assigned_to_id: bulkAssignee || undefined,
        }),
      });
      showToast(`Updated ${selectedIds.length} enquiries`);
      setSelectedIds([]);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleExport = async () => {
    try {
      await downloadFile(
        `/api/enquiries/export${toQuery({
          status,
          priority,
        })}`,
        'enquiries.xlsx'
      );
      showToast('Excel report downloaded');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const userName = (id?: string | number | null) => users.find((u) => String(u.id) === String(id))?.full_name || 'Unassigned';
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const execOpts = [{ value: '', label: 'Unassigned' }, ...users.map((u) => ({ value: String(u.id), label: u.full_name }))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Enquiries</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{total} total enquiry records</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={handleExport} data-testid="enquiries-export">
            <Download className="w-4 h-4" /> Export Excel
          </Button>
          <Button onClick={openCreate} data-testid="enquiries-create">
            <Plus className="w-4 h-4" /> New Enquiry
          </Button>
        </div>
      </div>

      <div className="glass-panel relative z-20 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            id="enquiries-search"
            data-testid="enquiries-search"
            placeholder="Search name, email, company…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <div className="w-40">
          <Select
            id="enquiries-filter-status"
            testId="enquiries-filter-status"
            ariaLabel="Filter by status"
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={STATUS_OPTS}
          />
        </div>
        <div className="w-40">
          <Select
            id="enquiries-filter-priority"
            testId="enquiries-filter-priority"
            ariaLabel="Filter by priority"
            value={priority}
            onChange={(v) => {
              setPriority(v);
              setPage(1);
            }}
            options={PRIORITY_OPTS}
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none px-2">
          <input
            type="checkbox"
            checked={unassignedOnly}
            data-testid="enquiries-filter-unassigned"
            onChange={(e) => {
              setUnassignedOnly(e.target.checked);
              setPage(1);
            }}
            className="rounded accent-[var(--accent)]"
          />
          Unassigned only
        </label>
      </div>

      {selectedIds.length > 0 && (
        <div className="glass-panel-strong rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3">
          <CheckSquare className="w-4 h-4 text-[var(--accent)]" />
          <span className="text-xs font-medium">{selectedIds.length} selected</span>
          <div className="w-36">
            <Select
              ariaLabel="Bulk status"
              value={bulkStatus}
              onChange={setBulkStatus}
              options={STATUS_OPTS.filter((o) => o.value !== '')}
            />
          </div>
          <div className="w-48">
            <Select ariaLabel="Bulk assignee" value={bulkAssignee} onChange={setBulkAssignee} options={execOpts} />
          </div>
          <Button size="sm" onClick={handleBulkUpdate} data-testid="enquiries-bulk-apply">
            Apply Bulk Update
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
            Clear
          </Button>
        </div>
      )}

      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="enquiries-table">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--surface-subtle)]">
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all visible enquiries"
                    checked={items.length > 0 && items.every((i) => selectedIds.includes(i.id))}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? items.map((i) => i.id) : [])
                    }
                    className="accent-[var(--accent)]"
                  />
                </th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Value</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={6} cols={9} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState
                      title="No enquiries found"
                      description="Adjust your filters or create a new customer enquiry."
                    />
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr
                    key={row.id}
                    className="border-t border-[var(--glass-border)] hover:bg-[var(--surface-row-hover)] transition-colors"
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select enquiry ${row.id}`}
                        checked={selectedIds.includes(row.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, row.id] : prev.filter((id) => id !== row.id)
                          )
                        }
                        className="accent-[var(--accent)]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--text-primary)]">{row.customer_name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{row.email}</div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{row.company || '—'}</td>
                    <td className="px-4 py-3"><StatusBadge value={row.status} /></td>
                    <td className="px-4 py-3"><StatusBadge value={row.priority} /></td>
                    <td className="px-4 py-3 tabular-nums">{formatCurrency(row.estimated_value)}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{userName(row.assigned_to_id)}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{formatDate(row.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit enquiry ${row.customer_name}`}
                          onClick={() => openEdit(row)}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete enquiry ${row.customer_name}`}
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
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Enquiry' : 'New Enquiry'}
        onClose={() => setModalOpen(false)}
        wide
        testId="enquiry-modal"
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Customer name" htmlFor="enq-name">
            <Input
              id="enq-name"
              required
              value={form.customer_name}
              onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
            />
          </Field>
          <Field label="Email" htmlFor="enq-email">
            <Input
              id="enq-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Field>
          <Field label="Phone" htmlFor="enq-phone">
            <Input id="enq-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Company" htmlFor="enq-company">
            <Input
              id="enq-company"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
            />
          </Field>
          <Field label="Status" htmlFor="enq-status">
            <Select
              id="enq-status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={STATUS_OPTS.filter((o) => o.value !== '')}
            />
          </Field>
          <Field label="Priority" htmlFor="enq-priority">
            <Select
              id="enq-priority"
              value={form.priority}
              onChange={(v) => setForm({ ...form, priority: v })}
              options={PRIORITY_OPTS.filter((o) => o.value !== '')}
            />
          </Field>
          <Field label="Estimated value ($)" htmlFor="enq-value">
            <Input
              id="enq-value"
              type="number"
              min="0"
              value={form.estimated_value}
              onChange={(e) => setForm({ ...form, estimated_value: e.target.value })}
            />
          </Field>
          <Field label="Assigned executive" htmlFor="enq-assignee">
            <Select
              id="enq-assignee"
              value={form.assigned_to_id}
              onChange={(v) => setForm({ ...form, assigned_to_id: v })}
              options={execOpts}
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="Requirements" htmlFor="enq-req">
              <Textarea
                id="enq-req"
                value={form.requirements}
                onChange={(e) => setForm({ ...form, requirements: e.target.value })}
              />
            </Field>
          </div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" data-testid="enquiry-save">
              {editing ? 'Save Changes' : 'Create Enquiry'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete enquiry?"
        message={`This will permanently remove the enquiry for ${deleteTarget?.customer_name}.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
