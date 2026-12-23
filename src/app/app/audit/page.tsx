import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, History, Search, ShieldCheck } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fmtDateTime } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

const labels: Record<string, string> = {
  products: 'Catalog', customers: 'Customer', suppliers: 'Supplier', employees: 'Employee',
  purchases: 'Purchase', expenses: 'Expense', other_incomes: 'Income', credit_entries: 'Credit entry',
  shifts: 'Attendance', leave_requests: 'Leave', sales: 'Sale', payments: 'Payment', stores: 'Shop', payroll_runs: 'Payroll', memberships: 'Team login', tenant_entitlements: 'Plan feature',
};

function changedKeys(before: any, after: any) {
  if (!before || !after) return '';
  const keys = Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]) && !['updated_at'].includes(k));
  return keys.slice(0, 5).join(', ');
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string; target?: string; error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role !== 'owner') redirect('/app');
  const supabase = await createClient();
  let query = supabase.from('audit_log').select('*').eq('tenant_id', ctx.tenant.id).order('created_at', { ascending: false }).limit(200);
  if (sp.target) query = query.eq('target_type', sp.target);
  const { data: logs } = await query;
  const visibleLogs = (logs || []).filter((l: any) => l.target_type !== 'tenant_entitlements');
  const rows = visibleLogs.filter((l: any) => !sp.q || `${l.action} ${l.target_type} ${l.target_id || ''} ${JSON.stringify(l.after || l.before || {})}`.toLowerCase().includes(sp.q.toLowerCase()));
  const actors = Array.from(new Set(rows.map((l: any) => l.actor_id).filter(Boolean)));
  const { data: profiles } = actors.length ? await supabase.from('profiles').select('id,full_name,email').in('id', actors) : { data: [] as any[] };
  const actorMap = new Map((profiles || []).map((p: any) => [p.id, p.full_name || p.email]));
  const targets = Array.from(new Set(visibleLogs.map((l: any) => l.target_type))).filter(Boolean);
  return (
    <div>
      <Link href="/app/settings" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Settings</Link>
      <PageHeader kicker="Security & accountability" title="Audit log" description="Who changed what, when, and on which record. Plan provisioning is kept in the platform audit; shop operations stay here." actions={<Badge tone="teal"><ShieldCheck size={12} className="mr-1 inline" /> Owner only</Badge>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Events" value={rows.length} hint="Latest 200" icon={<History size={15} />} />
        <Stat label="People" value={actors.length} hint="Actors in this view" icon={<ShieldCheck size={15} />} />
        <Stat label="Record types" value={targets.length} hint="Catalog, money, team…" icon={<History size={15} />} />
        <Stat label="Retention" value="Live" hint="Edits and deletes" icon={<ShieldCheck size={15} />} />
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <form action="/app/audit" className="flex flex-1 gap-2"><div className="relative flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q || ''} className="input pl-9" placeholder="Search action, record or value" /></div>{sp.target ? <input type="hidden" name="target" value={sp.target} /> : null}<button className="btn-soft btn-sm">Search</button></form>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">{['', ...targets].map((t) => <Link key={t || 'all'} href={t ? `/app/audit?target=${t}` : '/app/audit'} className={`pill shrink-0 ${sp.target === t || (!sp.target && !t) ? 'border-ink bg-ink text-white' : ''}`}>{t ? labels[t] || t : 'All'}</Link>)}</div>
      </div>
      <Card className="mt-3 p-0">
        <div className="border-b border-line px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Activity</div>
        <div className="divide-y divide-line">
          {rows.map((l: any) => {
            const before = l.before || {}; const after = l.after || {};
            const name = after.name || after.reference_no || after.description || after.source || after.title || before.name || before.reference_no || before.description || 'Record';
            return <details key={l.id} className="group/audit"><summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Badge tone={l.action === 'delete' ? 'rose' : l.action === 'insert' ? 'teal' : 'amber'}>{l.action}</Badge><span className="text-[11px] font-semibold">{labels[l.target_type] || l.target_type}</span><span className="truncate text-[11px] text-muted">{name}</span></div><div className="mt-1 text-[10px] text-muted">{actorMap.get(l.actor_id) || 'System / team member'} · {fmtDateTime(l.created_at)}</div></div><div className="shrink-0 text-right text-[9px] text-muted">{changedKeys(before, after) ? `${changedKeys(before, after)}` : l.action === 'insert' ? 'created' : l.action === 'delete' ? 'deleted' : 'updated'}</div></summary><div className="border-t border-line bg-soft/50 px-4 py-3 text-[10px] leading-relaxed text-muted"><div className="grid gap-3 sm:grid-cols-2"><div><div className="font-semibold text-ink">Before</div><pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(before, null, 2).slice(0, 1800) || '—'}</pre></div><div><div className="font-semibold text-ink">After</div><pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(after, null, 2).slice(0, 1800) || '—'}</pre></div></div></div></details>;
          })}
          {!rows.length ? <div className="p-10 text-center text-sm text-muted">No audit events yet. Add or edit a record and it will appear here.</div> : null}
        </div>
      </Card>
    </div>
  );
}
