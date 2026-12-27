import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Plus, Search, Upload, Pencil, Trash2 } from 'lucide-react';
import { apiRequest, formatDate, toQuery } from '../lib/api';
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

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  company: '',
  customer_type: 'company',
  industry: '',
  address: '',
  city: '',
  country: 'United States',
  notes: '',
};

export function CustomersPage() {
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/api/customers${toQuery({ q: search, page, page_size: 15 })}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiRequest(`/api/customers/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        showToast('Customer updated');
      } else {
        await apiRequest('/api/customers', { method: 'POST', body: JSON.stringify(form) });
        showToast('Customer created');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiRequest('/api/customers/import', { method: 'POST', body: fd });
      showToast(`Imported ${res.created} customer(s), skipped ${res.skipped}`);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/customers/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Customer deleted');
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Customers</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{total} customer profiles</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx"
            onChange={handleImport}
            className="hidden"
            data-testid="customers-import-input"
          />
          <Button variant="secondary" onClick={() => fileRef.current?.click()} data-testid="customers-import">
            <Upload className="w-4 h-4" /> Import Excel
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setForm(EMPTY_FORM);
              setModalOpen(true);
            }}
            data-testid="customers-create"
          >
            <Plus className="w-4 h-4" /> New Customer
          </Button>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            id="customers-search"
            placeholder="Search customers by name, email, company…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="customers-table">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--surface-subtle)]">
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Added</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={6} cols={6} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState title="No customers found" description="Create a customer or import an Excel file." />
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
                    <td className="px-4 py-3"><StatusBadge value={row.customer_type || 'company'} /></td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                      {[row.city, row.country].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{formatDate(row.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit customer ${row.name}`}
                          onClick={() => {
                            setEditing(row);
                            setForm({
                              name: row.name || '',
                              email: row.email || '',
                              phone: row.phone || '',
                              company: row.company || '',
                              customer_type: row.customer_type || 'company',
                              industry: row.industry || '',
                              address: row.address || '',
                              city: row.city || '',
                              country: row.country || 'United States',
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
                          aria-label={`Delete customer ${row.name}`}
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

      <Modal open={modalOpen} title={editing ? 'Edit Customer' : 'New Customer'} onClose={() => setModalOpen(false)} wide testId="customer-modal">
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Name" htmlFor="cust-name">
            <Input id="cust-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="cust-name" />
          </Field>
          <Field label="Email" htmlFor="cust-email">
            <Input id="cust-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} data-testid="cust-email" />
          </Field>
          <Field label="Phone" htmlFor="cust-phone">
            <Input id="cust-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Company" htmlFor="cust-company">
            <Input id="cust-company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </Field>
          <Field label="Customer type" htmlFor="cust-type">
            <Select
              id="cust-type"
              value={form.customer_type}
              onChange={(v) => setForm({ ...form, customer_type: v })}
              options={[
                { value: 'company', label: 'Company' },
                { value: 'individual', label: 'Individual' },
              ]}
            />
          </Field>
          <Field label="Industry" htmlFor="cust-industry">
            <Input id="cust-industry" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
          </Field>
          <Field label="City" htmlFor="cust-city">
            <Input id="cust-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </Field>
          <Field label="Country" htmlFor="cust-country">
            <Input id="cust-country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          </Field>
          <div className="md:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" data-testid="customer-save">{editing ? 'Save Changes' : 'Create Customer'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete customer?"
        message={`This will permanently remove ${deleteTarget?.name}.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
