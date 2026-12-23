import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn, lkr } from '@/lib/utils';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={cn('card p-4 sm:p-5', className)}>{children}</div>;
}

export function Stat({ label, value, hint, tone = 'default', icon }: {
  label: string; value: ReactNode; hint?: ReactNode; tone?: 'default'|'good'|'warn'|'bad'; icon?: ReactNode;
}) {
  const color = tone === 'good' ? 'text-teal' : tone === 'warn' ? 'text-amber' : tone === 'bad' ? 'text-rose' : 'text-ink';
  return (
    <div className="stat">
      <div className="flex items-start justify-between gap-3">
        <div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">{label}</div>
        {icon ? <div className="rounded-lg bg-paper p-1.5 text-muted">{icon}</div> : null}
      </div>
      <div className={cn('mt-2 text-[22px] font-semibold leading-none tracking-[-.04em] sm:text-2xl', color)}>{value}</div>
      {hint ? <div className="mt-2 text-xs text-muted">{hint}</div> : null}
    </div>
  );
}

export function Badge({ children, tone = 'default', className = '' }: { children: ReactNode; tone?: 'default'|'blue'|'teal'|'amber'|'rose'; className?: string }) {
  const map = { default: 'pill', blue: 'pill-blue', teal: 'pill-teal', amber: 'pill-amber', rose: 'pill-rose' };
  return <span className={cn(map[tone], className)}>{children}</span>;
}

export function PageHeader({ kicker, title, description, actions }: { kicker?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {kicker ? <div className="kicker mb-1.5">{kicker}</div> : null}
        <h1 className="h1">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-paper text-muted">+</div>
      <div className="mt-3 text-sm font-semibold">{title}</div>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Money({ value, compact = false }: { value: number | string | null | undefined; compact?: boolean }) {
  return <>{lkr(value, compact)}</>;
}

export function Divider() { return <div className="divider my-4" />; }

export function Avatar({ name, size = 'md' }: { name: string | null | undefined; size?: 'sm'|'md'|'lg' }) {
  const s = size === 'sm' ? 'h-8 w-8 text-[10px]' : size === 'lg' ? 'h-12 w-12 text-sm' : 'h-10 w-10 text-xs';
  const initials = (name || 'Axiora').split(' ').map(p => p[0]).filter(Boolean).slice(0,2).join('').toUpperCase();
  return <div className={cn('flex shrink-0 items-center justify-center rounded-full bg-ink font-semibold text-white', s)}>{initials}</div>;
}

export function LinkButton({ href, children, variant = 'primary', className = '' }: { href: string; children: ReactNode; variant?: 'primary'|'blue'|'soft'|'ghost'; className?: string }) {
  const map = { primary: 'btn-primary', blue: 'btn-blue', soft: 'btn-soft', ghost: 'btn-ghost' };
  return <Link href={href} className={cn(map[variant], className)}>{children}</Link>;
}

export function Progress({ value, max = 100, tone = 'blue' }: { value: number; max?: number; tone?: 'blue'|'teal'|'amber'|'rose' }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const bg = { blue: 'bg-blue', teal: 'bg-teal', amber: 'bg-amber', rose: 'bg-rose' }[tone];
  return <div className="h-2 overflow-hidden rounded-full bg-line/70"><div className={cn('h-full rounded-full', bg)} style={{ width: `${pct}%` }} /></div>;
}

export function MiniBar({ values, tone = 'blue' }: { values: number[]; tone?: 'blue'|'teal'|'amber'|'rose' }) {
  const max = Math.max(1, ...values);
  const bg = { blue: 'bg-blue', teal: 'bg-teal', amber: 'bg-amber', rose: 'bg-rose' }[tone];
  return (
    <div className="flex h-16 items-end gap-1.5">
      {values.map((v, i) => <div key={i} className={cn('flex-1 rounded-t-md', bg, i === values.length - 1 ? 'opacity-100' : 'opacity-70')} style={{ height: `${Math.max(6, (v / max) * 100)}%` }} />)}
    </div>
  );
}

export function TableShell({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={cn('table-wrap rounded-2xl border border-line bg-white', className)}><table className="table">{children}</table></div>;
}

export function Flash({ error, message }: { error?: string; message?: string }) {
  if (!error && !message) return null;
  return <div className={cn('mb-4 rounded-xl border px-4 py-3 text-sm', error ? 'border-rose/20 bg-rose/5 text-rose' : 'border-teal/20 bg-teal/5 text-teal')}>{error || message}</div>;
}
