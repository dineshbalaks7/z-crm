import React, { useState } from 'react';
import { Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Field, Input } from '../components/ui/Glass';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@meridiancrm.demo', password: 'Admin@12345' },
  { label: 'Sales Manager', email: 'manager@meridiancrm.demo', password: 'Manager@12345' },
  { label: 'Sales Executive', email: 'exec@meridiancrm.demo', password: 'Exec@12345' },
];

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err: any) {
      setError(err?.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md glass-panel-strong rounded-3xl p-8">
        <div className="flex items-center gap-3 mb-7">
          <div className="w-11 h-11 rounded-2xl bg-[var(--accent)] text-[var(--text-inverted)] flex items-center justify-center font-bold text-lg shadow-sm">
            Z
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">Z-CRM</h1>
            <p className="text-xs text-[var(--text-muted)]">Meridian Cloud Systems</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" data-testid="login-form">
          <Field label="Email address" htmlFor="login-email">
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="username"
                placeholder="you@meridiancrm.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10"
                data-testid="login-email"
              />
            </div>
          </Field>

          <Field label="Password" htmlFor="login-password">
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                id="login-password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10"
                data-testid="login-password"
              />
            </div>
          </Field>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[var(--danger-soft)] border border-red-500/25 px-3.5 py-2.5 text-xs text-[var(--danger)]"
            >
              {error}
            </div>
          )}

          <Button type="submit" size="lg" disabled={submitting} className="w-full" data-testid="login-submit">
            <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="mt-7 pt-5 border-t border-[var(--glass-border)]">
          <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2.5">
            Demo accounts
          </p>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                data-testid={`demo-${acc.label.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.password);
                  setError('');
                }}
                className="glass-card rounded-xl px-2.5 py-2 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] cursor-pointer transition-colors"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
