import React, { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Check, ChevronDown, X } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]',
        size === 'sm' && 'px-3 py-1.5 text-xs',
        size === 'md' && 'px-4 py-2 text-sm',
        size === 'lg' && 'px-5 py-2.5 text-sm',
        variant === 'primary' &&
          'bg-[var(--accent)] text-[var(--text-inverted)] hover:bg-[var(--accent-hover)] shadow-sm',
        variant === 'secondary' &&
          'glass-card text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]',
        variant === 'ghost' &&
          'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]',
        variant === 'danger' &&
          'bg-[var(--danger-soft)] text-[var(--danger)] border border-red-500/20 hover:bg-red-500/20',
        className
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium text-[var(--text-secondary)] tracking-wide"
      >
        {label}
      </label>
      {children}
      {hint && <span className="text-[11px] text-[var(--text-muted)]">{hint}</span>}
    </div>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(
        'glass-input w-full rounded-xl px-3.5 py-2 text-sm placeholder:text-[var(--text-muted)]',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={clsx(
        'glass-input w-full rounded-xl px-3.5 py-2 text-sm placeholder:text-[var(--text-muted)] resize-y min-h-[80px]',
        className
      )}
      {...props}
    />
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  id,
  name,
  value,
  onChange,
  options,
  placeholder = 'Select…',
  className,
  testId,
  disabled,
  ariaLabel,
}: {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  testId?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div ref={ref} className={clsx('relative', className)}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          'glass-input w-full rounded-xl px-3.5 py-2 text-sm flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-50',
          !selected && 'text-[var(--text-muted)]'
        )}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={clsx('w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <ul
          role="listbox"
          className="glass-panel-strong absolute z-50 mt-1.5 w-full max-h-60 overflow-auto rounded-xl p-1 shadow-xl"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={active}
                data-value={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={clsx(
                  'flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors',
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                )}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const BADGE_MAP: Record<string, string> = {
  pending: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
  contacted: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
  qualified: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/20',
  converted: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  closed: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/20',
  new: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
  proposal: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
  negotiation: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
  won: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  lost: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/20',
  low: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/20',
  medium: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
  high: 'bg-orange-500/14 text-orange-700 dark:text-orange-300 border-orange-500/25',
  urgent: 'bg-rose-500/14 text-rose-700 dark:text-rose-300 border-rose-500/25',
  draft: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/20',
  sent: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
  accepted: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  rejected: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/20',
  overdue: 'bg-rose-500/14 text-rose-700 dark:text-rose-300 border-rose-500/25',
  completed: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  upcoming: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
  admin: 'bg-teal-500/14 text-teal-700 dark:text-teal-300 border-teal-500/25',
  sales_manager: 'bg-indigo-500/14 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
  sales_executive: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/20',
  active: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  inactive: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/20',
};

export function StatusBadge({ value }: { value: string }) {
  const key = (value || '').toLowerCase();
  const cls = BADGE_MAP[key] || 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/20';
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize whitespace-nowrap',
        cls
      )}
    >
      {(value || '').replace(/_/g, ' ')}
    </span>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
  testId,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  testId?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={testId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={clsx(
          'glass-panel-strong w-full rounded-2xl max-h-[90vh] flex flex-col overflow-hidden',
          wide ? 'max-w-3xl' : 'max-w-xl'
        )}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--glass-border)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel} testId="confirm-dialog">
      <p className="text-sm text-[var(--text-secondary)] mb-6">{message}</p>
      <div className="flex items-center justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} data-testid="confirm-cancel">
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} data-testid="confirm-accept">
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function SkeletonRows({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-t border-[var(--glass-border)]">
          {Array.from({ length: cols }).map((__, j) => (
            <td key={j} className="px-4 py-3.5">
              <div className="h-3.5 rounded-full bg-[var(--surface-subtle)] animate-pulse w-3/4" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      <p className="text-sm font-medium text-[var(--text-primary)]">{title}</p>
      <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
