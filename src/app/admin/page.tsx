import Link from 'next/link';
import { ArrowRight, Banknote, CircleDollarSign, Database, FileText, Globe2, Newspaper, Sparkles, Store, TrendingUp, Users } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { PLAN_META } from '@/lib/plans';
import { fmtDate, lkr, num } from '@/lib/utils';
import { Badge, Card, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

function dayKey(date: Date) { return date.toISOString().slice(0, 10); }

export default async function AdminHome() {
  const { supabase } = await requireAdmin();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data: tenants }, { data: stores }, { data: sales }, { data: briefs }, { data: members }, { data: audits }, { data: news }] = await Promise.all([
    supabase.from('tenants').select('id,name,plan,status,trial_ends_at,created_at,category').order('created_at', { ascending: false }),
    supabase.from('stores').select('id,tenant_id'),
    supabase.from('sales').select('total,tenant_id,created_at').gte('created_at', since),
    supabase.from('ai_briefs').select('id,tenant_id,created_at,model,status').gte('created_at', since),
    supabase.from('memberships').select('tenant_id,role'),
    supabase.from('audit_log').select('id,tenant_id,action,target_type,created_at').order('created_at', { ascending: false }).limit(8),
    supabase.from('news_posts').select('id,status'),
  ]);
  const list = tenants || [];
  const active = list.filter((t: any) => t.status === 'active');
  const trials = list.filter((t: any) => t.status === 'trial');
  const mrr = active.reduce((s: number, t: any) => s + (PLAN_META[t.plan as keyof typeof PLAN_META]?.price || 0), 0);
  const sales30 = (sales || []).reduce((s: number, x: any) => s + Number(x.total), 0);
  const planCounts = ['essential', 'growth', 'pro'].map((plan) => ({ plan, count: list.filter((t: any) => t.plan === plan).length }));
  const days = Array.from({ length: 14 }).map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); const key = dayKey(d); return { key, label: d.toLocaleDateString('en-LK', { day: 'numeric' }), total: (sales || []).filter((x: any) => String(x.created_at).slice(0, 10) === key).reduce((s: number, x: any) => s + Number(x.total), 0) }; });
  const chartMax = Math.max(1, ...days.map((d) => d.total));
  const topTenants = list.map((t: any) => ({ ...t, sales: (sales || []).filter((x: any) => x.tenant_id === t.id).reduce((s: number, x: any) => s + Number(x.total), 0), stores: (stores || []).filter((x: any) => x.tenant_id === t.id).length, users: (members || []).filter((x: any) => x.tenant_id === t.id).length })).sort((a: any, b: any) => b.sales - a.sales).slice(0, 6);
  const published = (news || []).filter((n: any) => n.status === 'published').length;
  const health = [
    { label: 'Supabase', ok: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL), detail: process.env.NEXT_PUBLIC_SUPABASE_URL ? 'Connected' : 'Not configured' },
    { label: 'DeepSeek', ok: Boolean(process.env.DEEPSEEK_API_KEY), detail: process.env.DEEPSEEK_API_KEY ? 'Key configured' : 'Local fallback' },
    { label: 'Weather', ok: true, detail: 'Open-Meteo free' },
    { label: 'Newsroom', ok: published > 0, detail: `${published} published` },
  ];
  return (
    <div>
      <PageHeader kicker="Platform control room" title="Axiora console" description="Commercial health, tenant activity, content and AI operations in one place." actions={<><Link href="/admin/tenants" className="btn-primary btn-sm">Manage shops <ArrowRight size={14} /></Link><Link href="/admin/news" className="btn-soft btn-sm"><Newspaper size={14} /> Newsroom</Link></>} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Workspaces" value={list.length} hint={`${trials.length} on trial · ${active.length} paying`} icon={<Store size={15} />} />
        <Stat label="MRR" value={lkr(mrr, true)} hint={`ARR ${lkr(mrr * 12, true)}`} tone="good" icon={<CircleDollarSign size={15} />} />
        <Stat label="Sales · 30 days" value={lkr(sales30, true)} hint={`${num(sales?.length)} bills across tenants`} icon={<TrendingUp size={15} />} />
        <Stat label="Team accounts" value={members?.length || 0} hint={`${stores?.length || 0} store${(stores?.length || 0) === 1 ? '' : 's'}`} icon={<Users size={15} />} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.35fr_.65fr]">
        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Gross sales</div><div className="text-[11px] text-muted">Last 14 days across the platform</div></div><Badge tone="teal">{lkr(sales30, true)} / 30d</Badge></div>
          <div className="p-4">
            <div className="flex h-40 items-end gap-1.5">{days.map((d) => <div key={d.key} className="flex flex-1 flex-col items-center gap-1"><div className="flex h-32 w-full items-end rounded-[5px] bg-soft"><div className="w-full rounded-[5px] bg-ink" style={{ height: `${Math.max(3, (d.total / chartMax) * 100)}%` }} /></div><span className="text-[8px] text-muted">{d.label}</span></div>)}</div>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center"><div><div className="text-[9px] text-muted">Today</div><div className="text-sm font-semibold">{lkr(days[days.length - 1].total, true)}</div></div><div><div className="text-[9px] text-muted">Best day</div><div className="text-sm font-semibold">{lkr(Math.max(...days.map(d => d.total)), true)}</div></div><div><div className="text-[9px] text-muted">Active shops</div><div className="text-sm font-semibold">{active.length} / {list.length}</div></div></div>
          </div>
        </Card>
        <div className="space-y-3">
          <Card><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Plan mix</div><div className="mt-3 space-y-3">{planCounts.map((p) => <div key={p.plan}><div className="flex justify-between text-[11px]"><span className="capitalize text-muted">{p.plan}</span><span className="font-semibold">{p.count}</span></div><div className="mt-1 h-2 rounded-full bg-soft"><div className="h-full rounded-full bg-blue" style={{ width: `${list.length ? (p.count / list.length) * 100 : 0}%` }} /></div></div>)}</div><div className="mt-4 border-t border-line pt-3 text-[10px] text-muted">Trial conversion: <span className="font-semibold text-ink">{list.length ? Math.round((active.length / list.length) * 100) : 0}%</span> of workspaces paying.</div></Card>
          <Card><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Health</div><div className="mt-3 space-y-2">{health.map((h) => <div key={h.label} className="flex items-center justify-between text-[11px]"><span className="text-muted">{h.label}</span><span className={`inline-flex items-center gap-1.5 font-semibold ${h.ok ? 'text-[#248A3D]' : 'text-amber'}`}><span className={`h-1.5 w-1.5 rounded-full ${h.ok ? 'bg-teal' : 'bg-amber'}`} />{h.detail}</span></div>)}</div></Card>
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.25fr_.75fr]">
        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Top shops by 30-day sales</div><Link href="/admin/tenants" className="text-[10px] font-semibold text-blue">All shops</Link></div>
          <div className="table-wrap"><table className="table"><thead><tr><th>Shop</th><th>Plan</th><th>Users</th><th className="text-right">Sales 30d</th><th>Status</th></tr></thead><tbody>{topTenants.map((t: any) => <tr key={t.id}><td><Link href={`/admin/tenants?tenant=${t.id}`} className="font-semibold hover:text-blue">{t.name}</Link><div className="text-[10px] text-muted">{t.category} · {t.stores} store{t.stores === 1 ? '' : 's'}</div></td><td className="capitalize text-[11px]">{t.plan}</td><td className="text-[11px]">{t.users}</td><td className="text-right font-semibold">{lkr(t.sales, true)}</td><td><Badge tone={t.status === 'active' ? 'teal' : t.status === 'trial' ? 'amber' : 'rose'}>{t.status}</Badge></td></tr>)}{!topTenants.length ? <tr><td colSpan={5} className="py-8 text-center text-sm text-muted">No tenants yet.</td></tr> : null}</tbody></table></div>
        </Card>
        <div className="space-y-3">
          <Card className="p-0"><div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Recent activity</div><Link href="/admin/audit" className="text-[10px] font-semibold text-blue">Audit</Link></div><div className="divide-y divide-line">{(audits || []).map((a: any) => <div key={a.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-[10px]"><span className="text-muted"><span className="font-semibold capitalize text-ink">{a.action}</span> {a.target_type}</span><span className="text-[9px] text-muted">{fmtDate(a.created_at)}</span></div>)}{!audits?.length ? <div className="p-4 text-[11px] text-muted">No activity yet.</div> : null}</div></Card>
          <Card><div className="flex items-center justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">AI output</div><div className="mt-1 text-lg font-semibold">{briefs?.length || 0} runs</div><div className="text-[10px] text-muted">Last 30 days</div></div><div className="rounded-[12px] bg-blue/10 p-3 text-blue"><Sparkles size={18} /></div></div><Link href="/admin/ai" className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-blue">Open AI operations <ArrowRight size={12} /></Link></Card>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[{ href: '/admin/tenants', icon: Store, label: 'Shops' }, { href: '/admin/news', icon: Newspaper, label: 'Newsroom' }, { href: '/admin/ai', icon: Sparkles, label: 'AI runs' }, { href: '/admin/audit', icon: FileText, label: 'Audit trail' }].map((a) => <Link key={a.href} href={a.href} className="card flex items-center gap-2.5 p-3.5 text-[11px] font-semibold transition hover:-translate-y-0.5"><span className="rounded-[10px] bg-soft p-2"><a.icon size={15} /></span>{a.label}</Link>)}
      </div>
      <div className="mt-3 text-right text-[9px] text-muted">Data source: live Supabase · generated {new Date().toLocaleString('en-LK')}</div>
    </div>
  );
}
