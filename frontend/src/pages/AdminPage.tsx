import React, { useEffect, useState, useCallback } from 'react';
import { Shield, Users, History, Building2, KeyRound, Copy, Trash2 } from 'lucide-react';
import { apiRequest, formatDateTime } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Button, Field, Input, Modal, StatusBadge } from '../components/ui/Glass';

export function AdminPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'users' | 'audit' | 'settings'>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [newKeyName, setNewKeyName] = useState('Z-Operator Access');
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [settings, setSettings] = useState<any>({
    company_name: 'Meridian Cloud Systems',
    currency: 'USD',
    default_tax_rate: 10,
    support_email: 'support@meridiancloud.demo',
  });

  const loadAll = useCallback(async () => {
    try {
      const [u, a, s, k] = await Promise.all([
        apiRequest('/api/users'),
        apiRequest('/api/audit-logs?limit=50'),
        apiRequest('/api/settings/company'),
        apiRequest('/api/settings/api-keys').catch(() => []),
      ]);
      setUsers(Array.isArray(u) ? u : u.items || []);
      setLogs(Array.isArray(a) ? a : a.items || []);
      setApiKeys(Array.isArray(k) ? k : []);
      if (s) setSettings(s);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/settings/company', {
        method: 'PUT',
        body: JSON.stringify({
          ...settings,
          default_tax_rate: Number(settings.default_tax_rate || 0),
        }),
      });
      showToast('Company settings updated');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleGenerateKey = async () => {
    try {
      const res = await apiRequest('/api/settings/api-keys', {
        method: 'POST',
        body: JSON.stringify({ name: newKeyName.trim() || 'Z-Operator Access' }),
      });
      setGeneratedKey(res.api_key);
      showToast('API key generated — copy it now, it will not be shown again.');
      loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleRevokeKey = async (id: string, permanent = false) => {
    try {
      await apiRequest(`/api/settings/api-keys/${id}${permanent ? '?permanent=true' : ''}`, { method: 'DELETE' });
      showToast(permanent ? 'API key deleted' : 'API key revoked');
      loadAll();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <Shield className="w-5 h-5 text-[var(--accent)]" /> Administration
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Manage users, role-based access, audit trails, and company defaults.
        </p>
      </div>

      <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-panel">
        {[
          { id: 'users', label: 'Users', icon: Users },
          { id: 'audit', label: 'Audit Logs', icon: History },
          { id: 'settings', label: 'Company Settings', icon: Building2 },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'users' && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--surface-subtle)]">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-[var(--glass-border)]">
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{u.full_name}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{u.email}</td>
                    <td className="px-4 py-3"><StatusBadge value={u.role} /></td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{u.department || 'Sales'}</td>
                    <td className="px-4 py-3"><StatusBadge value={u.is_active ? 'active' : 'inactive'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--surface-subtle)]">
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-t border-[var(--glass-border)]">
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{l.action}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{l.entity_type} #{l.entity_id ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{l.details || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{formatDateTime(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="space-y-4 w-full">
          <form onSubmit={saveSettings} className="glass-panel rounded-2xl p-6 space-y-4">
            <Field label="Company name" htmlFor="set-name">
              <Input
                id="set-name"
                value={settings.company_name || ''}
                onChange={(e) => setSettings({ ...settings, company_name: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Currency" htmlFor="set-currency">
                <Input
                  id="set-currency"
                  value={settings.currency || 'USD'}
                  onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                />
              </Field>
              <Field label="Default tax rate (%)" htmlFor="set-tax">
                <Input
                  id="set-tax"
                  type="number"
                  value={settings.default_tax_rate ?? 10}
                  onChange={(e) => setSettings({ ...settings, default_tax_rate: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Support email" htmlFor="set-email">
              <Input
                id="set-email"
                type="email"
                value={settings.support_email || ''}
                onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
              />
            </Field>
            <Button type="submit">Save Settings</Button>
          </form>

          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--accent)]" /> API Keys
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Generate a scoped <code className="font-mono">X-API-Key</code> bound to your Admin credentials. Keys are SHA-256 hashed at rest and shown only once.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[200px]">
                <Field label="Key label" htmlFor="api-key-name">
                  <Input
                    id="api-key-name"
                    data-testid="api-key-name"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="e.g. Z-Operator Key"
                  />
                </Field>
              </div>
              <Button type="button" onClick={handleGenerateKey} data-testid="generate-api-key">
                <KeyRound className="w-4 h-4" /> Generate API Key
              </Button>
            </div>

            <div className="divide-y divide-[var(--glass-border)] border-t border-[var(--glass-border)]">
              {apiKeys.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] pt-3">No API keys generated yet.</p>
              ) : (
                apiKeys.map((k) => (
                  <div key={k.id} className="flex items-center justify-between py-2.5 gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        {k.name} <span className="font-mono text-[11px] text-[var(--text-muted)]">({k.key_prefix}…)</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Created {formatDateTime(k.created_at)}
                        {k.last_used_at ? ` · Last used ${formatDateTime(k.last_used_at)}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge value={k.is_active ? 'active' : 'inactive'} />
                      {k.is_active ? (
                        <button
                          type="button"
                          title="Revoke key"
                          aria-label={`Revoke ${k.name}`}
                          onClick={() => handleRevokeKey(k.id, false)}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-amber-600 hover:bg-amber-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          title="Delete revoked key"
                          aria-label={`Delete ${k.name}`}
                          onClick={() => handleRevokeKey(k.id, true)}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={!!generatedKey}
        title="API Key Generated"
        onClose={() => setGeneratedKey(null)}
        testId="api-key-modal"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Copy your new API key now. For security reasons, it will <strong>not</strong> be displayed again once you close this dialog.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs font-mono bg-[var(--surface-subtle)] border border-[var(--glass-border-strong)] px-3.5 py-2.5 rounded-xl break-all select-all">
              {generatedKey}
            </code>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                if (generatedKey) navigator.clipboard?.writeText(generatedKey);
                showToast('Copied API key');
              }}
            >
              <Copy className="w-3.5 h-3.5" /> Copy
            </Button>
          </div>
          <div className="flex justify-end pt-1">
            <Button type="button" onClick={() => setGeneratedKey(null)} data-testid="api-key-done">
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
