import React, { useEffect, useState, useCallback } from 'react';
import { Plus, FileDown, Trash2 } from 'lucide-react';
import { apiRequest, downloadFile, formatCurrency, formatDate } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Button, EmptyState, Field, Input, Modal, Select, StatusBadge } from '../components/ui/Glass';

export function QuotationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [customerId, setCustomerId] = useState('');
  const [status, setStatus] = useState('Draft');
  const [taxRate, setTaxRate] = useState('10');
  const [discountPct, setDiscountPct] = useState('0');
  const [lines, setLines] = useState([{ description: 'Meridian Cloud Enterprise License', quantity: 1, unit_price: 12000 }]);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/api/quotations');
      setItems(Array.isArray(res) ? res : res.items || []);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
    apiRequest('/api/customers?page=1&page_size=100').then((r) => setCustomers(r.items || [])).catch(() => {});
  }, [load]);

  const subtotal = lines.reduce((acc, l) => acc + Number(l.quantity || 0) * Number(l.unit_price || 0), 0);
  const afterDiscount = subtotal * (1 - Number(discountPct || 0) / 100);
  const tax = (afterDiscount * Number(taxRate || 0)) / 100;
  const total = Math.max(0, afterDiscount + tax);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => String(c.id) === customerId);
    try {
      await apiRequest('/api/quotations', {
        method: 'POST',
        body: JSON.stringify({
          customer_id: customerId || null,
          customer_name: cust?.name || 'Walk-in Customer',
          status,
          tax_pct: Number(taxRate || 0),
          discount_pct: Number(discountPct || 0),
          items: lines.map((l) => ({
            description: l.description,
            quantity: Number(l.quantity || 1),
            unit_price: Number(l.unit_price || 0),
          })),
        }),
      });
      showToast('Quotation created');
      setModalOpen(false);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Quotations</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{items.length} quotations generated</p>
        </div>
        <Button onClick={() => setModalOpen(true)} data-testid="quotations-create">
          <Plus className="w-4 h-4" /> New Quotation
        </Button>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="quotations-table">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--surface-subtle)]">
                <th className="px-4 py-3">Quote #</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Subtotal</th>
                <th className="px-4 py-3">Tax</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">PDF</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState title="No quotations yet" description="Create a quotation with line items and download as PDF." />
                  </td>
                </tr>
              ) : (
                items.map((q) => (
                  <tr key={q.id} className="border-t border-[var(--glass-border)] hover:bg-[var(--surface-row-hover)]">
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{q.quote_number}</td>
                    <td className="px-4 py-3"><StatusBadge value={q.status} /></td>
                    <td className="px-4 py-3 tabular-nums">{formatCurrency(q.subtotal)}</td>
                    <td className="px-4 py-3 tabular-nums text-[var(--text-secondary)]">{q.tax_pct}%</td>
                    <td className="px-4 py-3 tabular-nums font-semibold">{formatCurrency(q.total)}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{formatDate(q.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => downloadFile(`/api/quotations/${q.id}/pdf`, `${q.quote_number}.pdf`).catch((e) => showToast(e.message, 'error'))}
                      >
                        <FileDown className="w-3.5 h-3.5" /> PDF
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="New Quotation" onClose={() => setModalOpen(false)} wide>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Customer" htmlFor="q-customer">
              <Select
                id="q-customer"
                value={customerId}
                onChange={setCustomerId}
                options={[
                  { value: '', label: 'Select customer…' },
                  ...customers.map((c) => ({ value: String(c.id), label: `${c.name}${c.company ? ` (${c.company})` : ''}` })),
                ]}
              />
            </Field>
            <Field label="Status" htmlFor="q-status">
              <Select
                id="q-status"
                value={status}
                onChange={setStatus}
                options={[
                  { value: 'Draft', label: 'Draft' },
                  { value: 'Sent', label: 'Sent' },
                  { value: 'Accepted', label: 'Accepted' },
                  { value: 'Rejected', label: 'Rejected' },
                ]}
              />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Line items</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setLines([...lines, { description: '', quantity: 1, unit_price: 0 }])}
              >
                <Plus className="w-3.5 h-3.5" /> Add item
              </Button>
            </div>
            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <Input
                    required
                    placeholder="Description"
                    value={line.description}
                    onChange={(e) =>
                      setLines(lines.map((l, i) => (i === idx ? { ...l, description: e.target.value } : l)))
                    }
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    type="number"
                    min="1"
                    value={line.quantity}
                    onChange={(e) =>
                      setLines(lines.map((l, i) => (i === idx ? { ...l, quantity: Number(e.target.value) } : l)))
                    }
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    type="number"
                    min="0"
                    value={line.unit_price}
                    onChange={(e) =>
                      setLines(lines.map((l, i) => (i === idx ? { ...l, unit_price: Number(e.target.value) } : l)))
                    }
                  />
                </div>
                <div className="col-span-1 text-right">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                      className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Tax rate (%)" htmlFor="q-tax">
              <Input id="q-tax" type="number" min="0" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
            </Field>
            <Field label="Discount (%)" htmlFor="q-discount">
              <Input id="q-discount" type="number" min="0" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} />
            </Field>
          </div>

          <div className="glass-card rounded-xl p-4 flex flex-wrap justify-between items-center text-sm">
            <span className="text-[var(--text-secondary)]">Subtotal: {formatCurrency(subtotal)} · Tax: {formatCurrency(tax)}</span>
            <span className="font-semibold text-[var(--accent)] tabular-nums">Total: {formatCurrency(total)}</span>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Quotation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
