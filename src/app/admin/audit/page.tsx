import Link from 'next/link';
import { ArrowRight, History, Search, ShieldCheck } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { fmtDateTime } from '@/lib/utils';
import { Badge, Card, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ q?: string; action?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  let q = supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(300);
  if (sp.action) q = q.eq('action', sp.action);
  const [{ data: logs }, { data: tenants }, { data: profiles }] = await Promise.all([
    q,
    supabase.from('tenants').select('id,name,plan'),
    supabase.from('profiles').select('id,full_name,email'),
  ]);
  const tenantMap = new Map((tenants || []).map((t: any) => [t.id, t.name]));
  const actorMap = new Map((profiles || []).map((p: any) => [p.id, p.full_name || p.email]));
  const rows = (logs || []).filter((l: any) => !sp.q || `${l.action} ${l.target_type} ${tenantMap.get(l.tenant_id) || ''} ${JSON.stringify(l.after || {})}`.toLowerCase().includes(sp.q.toLowerCase()));
  return (
    <div>
      <PageHeader kicker="Security" title="Platform audit" description="Every write across every shop, with the actor and the before/after record." actions={<Link href="/admin/tenants" className="btn-soft btn-sm">Shops <ArrowRight size={13} /></Link>} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Events" value={rows.length} hint="Latest 300" icon={<History size={15} />} />
        <Stat label="Shops" value={new Set(rows.map((r: any) => r.tenant_id)).size} hint="With activity" icon={<ShieldCheck size={15} />} />
        <Stat label="Actions" value={new Set(rows.map((r: any) => r.action)).size} hint="insert / update / delete" icon={<History size={15} />} />
        <Stat label="Actors" value={new Set(rows.map((r: any) => r.actor_id).filter(Boolean)).size} hint="Humans and system" icon={<ShieldCheck size={15} />} />
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row"><form action="/admin/audit" className="flex flex-1 gap-2"><div className="relative flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q || ''} className="input pl-9" placeholder="Search shop, action or value" /></div>{sp.action ? <input type="hidden" name="action" value={sp.action} /> : null}<button className="btn-soft btn-sm">Search</button></form><div className="flex gap-1.5">{['', 'insert', 'update', 'delete'].map((a) => <Link key={a || 'all'} href={a ? `/admin/audit?action=${a}` : '/admin/audit'} className={`pill ${sp.action === a || (!sp.action && !a) ? 'border-ink bg-ink text-white' : ''}`}>{a || 'All'}</Link>)}</div></div>
      <Card className="mt-3 p-0"><div className="divide-y divide-line">{(rows || []).map((l: any) => <div key={l.id} className="px-4 py-3"><div className="flex flex-wrap items-center gap-2"><Badge tone={l.action === 'delete' ? 'rose' : l.action === 'insert' ? 'teal' : 'amber'}>{l.action}</Badge><span className="text-[11px] font-semibold">{tenantMap.get(l.tenant_id) || 'Platform'}</span><span className="text-[10px] text-muted">{l.target_type}</span><span className="ml-auto text-[9px] text-muted">{fmtDateTime(l.created_at)}</span></div><div className="mt-1 text-[10px] text-muted">{actorMap.get(l.actor_id) || 'System / admin'} · {l.target_id || 'no id'}</div></div>)}{!rows?.length ? <div className="p-10 text-center text-sm text-muted">No audit events yet.</div> : null}</div></Card>
    </div>
  );
}
