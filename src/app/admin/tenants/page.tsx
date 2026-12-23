import Link from 'next/link';
import { ArrowRight, Building2, CalendarPlus, CreditCard, Search, Store, ToggleLeft, Users } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { PLAN_META, PLAN_ORDER } from '@/lib/plans';
import { adminExtendTrial, adminSetFeature, adminSetPlan, adminSetStatus } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Badge, Card, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function AdminTenants({ searchParams }: { searchParams: Promise<{ tenant?: string; q?: string; status?: string; plan?: string; error?: string; message?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data: tenants }, { data: stores }, { data: ents }, { data: members }, { data: sales }, { data: planFeatures }] = await Promise.all([
    supabase.from('tenants').select('*').order('created_at', { ascending: false }),
    supabase.from('stores').select('id,tenant_id,name'),
    supabase.from('tenant_entitlements').select('*'),
    supabase.from('memberships').select('tenant_id,role'),
    supabase.from('sales').select('tenant_id,total').gte('created_at', since),
    supabase.from('plan_features').select('feature_key').order('feature_key'),
  ]);
  const filtered = (tenants || []).filter((t: any) => (!sp.status || t.status === sp.status) && (!sp.plan || t.plan === sp.plan) && (!sp.q || `${t.name} ${t.category} ${t.phone || ''}`.toLowerCase().includes(sp.q.toLowerCase())));
  const selected = (tenants || []).find((t: any) => t.id === sp.tenant) || filtered[0];
  const selectedEnts = (ents || []).filter((e: any) => e.tenant_id === selected?.id);
  const selectedStores = (stores || []).filter((s: any) => s.tenant_id === selected?.id);
  const selectedUsers = (members || []).filter((m: any) => m.tenant_id === selected?.id);
  const selectedSales = (sales || []).filter((s: any) => s.tenant_id === selected?.id).reduce((sum: number, s: any) => sum + Number(s.total), 0);
  const mrr = (tenants || []).filter((t: any) => t.status === 'active').reduce((s: number, t: any) => s + (PLAN_META[t.plan as keyof typeof PLAN_META]?.price || 0), 0);
  const featureKeys = Array.from(new Set([...(planFeatures || []).map((f: any) => f.feature_key), ...selectedEnts.map((e: any) => e.feature_key)])).sort();
  return (
    <div>
      <PageHeader kicker="Commercial" title="Shops" description="Search every workspace, change plans, manage trials and override any entitlement." actions={<Link href="/admin" className="btn-soft btn-sm">Overview</Link>} />
      {sp.error ? <div className="mb-3 rounded-xl border border-rose/20 bg-rose/5 px-4 py-3 text-sm text-rose">{sp.error}</div> : null}
      {sp.message ? <div className="mb-3 rounded-xl border border-teal/20 bg-teal/5 px-4 py-3 text-sm text-teal">{sp.message}</div> : null}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Workspaces" value={tenants?.length || 0} hint={`${(tenants || []).filter((t: any) => t.status === 'trial').length} trials`} icon={<Building2 size={15} />} />
        <Stat label="MRR" value={lkr(mrr, true)} hint="Active subscriptions" tone="good" icon={<CreditCard size={15} />} />
        <Stat label="Stores" value={stores?.length || 0} hint="Across every shop" icon={<Store size={15} />} />
        <Stat label="Team logins" value={members?.length || 0} hint="Owner, manager, cashier" icon={<Users size={15} />} />
      </div>
      <div className="mt-3 card p-3">
        <form className="grid gap-2 sm:grid-cols-[1fr_140px_140px_auto]" action="/admin/tenants">
          <div className="relative"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q || ''} className="input pl-9" placeholder="Search shop, category or phone" /></div>
          <select name="status" defaultValue={sp.status || ''} className="select"><option value="">All statuses</option><option value="trial">Trial</option><option value="active">Active</option><option value="past_due">Past due</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option></select>
          <select name="plan" defaultValue={sp.plan || ''} className="select"><option value="">All plans</option>{PLAN_ORDER.map((p) => <option key={p} value={p}>{PLAN_META[p].name}</option>)}</select>
          <button className="btn-primary btn-sm">Filter</button>
        </form>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1.2fr_.8fr]">
        <div className="table-wrap rounded-2xl border border-line bg-white"><table className="table"><thead><tr><th>Business</th><th>Plan</th><th>Status</th><th>Stores</th><th>Created</th><th></th></tr></thead><tbody>{filtered.map((t: any) => { const count = (stores || []).filter((s: any) => s.tenant_id === t.id).length; return <tr key={t.id} className={selected?.id === t.id ? 'bg-blue/5' : ''}><td><div className="font-semibold">{t.name}</div><div className="text-[10px] text-muted">{t.category} · {t.phone || 'no phone'}</div></td><td className="capitalize">{t.plan}</td><td><Badge tone={t.status === 'active' ? 'teal' : t.status === 'trial' ? 'amber' : 'rose'}>{t.status}</Badge></td><td className="text-[11px]">{count}</td><td className="text-[11px] text-muted">{fmtDate(t.created_at)}</td><td className="text-right"><Link href={`/admin/tenants?tenant=${t.id}`} className="text-[10px] font-semibold text-blue">Manage</Link></td></tr>; })}{!filtered.length ? <tr><td colSpan={6} className="py-10 text-center text-sm text-muted">No workspaces match this filter.</td></tr> : null}</tbody></table></div>
        {selected ? <div className="space-y-3">
          <Card>
            <div className="flex items-start justify-between gap-2"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Selected workspace</div><div className="mt-1 text-lg font-semibold">{selected.name}</div><div className="text-[10px] text-muted">{selected.slug} · {selected.category}</div></div><Badge tone={selected.status === 'active' ? 'teal' : selected.status === 'trial' ? 'amber' : 'rose'}>{selected.status}</Badge></div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]"><div className="rounded-xl bg-soft p-2.5"><div className="text-[9px] text-muted">Stores</div><div className="font-semibold">{selectedStores.length}</div></div><div className="rounded-xl bg-soft p-2.5"><div className="text-[9px] text-muted">Team logins</div><div className="font-semibold">{selectedUsers.length}</div></div><div className="rounded-xl bg-soft p-2.5"><div className="text-[9px] text-muted">Sales · 30d</div><div className="font-semibold">{lkr(selectedSales, true)}</div></div><div className="rounded-xl bg-soft p-2.5"><div className="text-[9px] text-muted">Trial ends</div><div className="font-semibold">{selected.trial_ends_at ? fmtDate(selected.trial_ends_at) : '—'}</div></div></div>
            <div className="mt-3"><div className="text-[10px] font-semibold text-muted">Stores</div><div className="mt-1 flex flex-wrap gap-1.5">{selectedStores.map((s: any) => <span key={s.id} className="pill">{s.name}</span>)}{!selectedStores.length ? <span className="text-[10px] text-muted">No stores</span> : null}</div></div>
          </Card>
          <Card><div className="text-sm font-semibold">Plan</div><form action={adminSetPlan} className="mt-3 flex gap-2"><input type="hidden" name="tenant_id" value={selected.id} /><select name="plan" defaultValue={selected.plan} className="select">{PLAN_ORDER.map(p => <option key={p} value={p}>{PLAN_META[p].name} · {lkr(PLAN_META[p].price)}/mo</option>)}</select><button className="btn-primary btn-sm">Set</button></form><div className="mt-2 text-[10px] text-muted">A plan change refreshes entitlements. Manual overrides survive until the next change.</div></Card>
          <Card><div className="text-sm font-semibold">Status & trial</div><form action={adminSetStatus} className="mt-3 flex gap-2"><input type="hidden" name="tenant_id" value={selected.id} /><select name="status" defaultValue={selected.status} className="select"><option value="trial">Trial</option><option value="active">Active</option><option value="past_due">Past due</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option></select><button className="btn-soft btn-sm">Save</button></form><form action={adminExtendTrial} className="mt-2 flex gap-2"><input type="hidden" name="tenant_id" value={selected.id} /><input name="days" type="number" min="1" max="90" defaultValue="7" className="input" /><button className="btn-soft btn-sm"><CalendarPlus size={13} /> Extend</button></form></Card>
          <Card className="p-0"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Feature overrides</div><div className="divide-y divide-line/70 max-h-[420px] overflow-auto">{selectedEnts.map((e: any) => <div key={e.feature_key} className="px-4 py-2.5"><div className="flex items-center justify-between gap-2"><div><div className="text-[11px] font-medium">{e.feature_key}</div><div className="text-[9px] text-muted">{e.source}{e.limit_value !== null ? ` · limit ${e.limit_value}` : ''}</div></div><form action={adminSetFeature} className="flex items-center gap-1.5"><input type="hidden" name="tenant_id" value={selected.id} /><input type="hidden" name="feature_key" value={e.feature_key} /><input type="number" name="limit_value" defaultValue={e.limit_value ?? ''} placeholder="limit" className="input h-8 w-20 px-2 py-0 text-[10px]" /><select name="enabled" defaultValue={String(e.enabled)} className="select h-8 w-20 px-2 py-0 text-[10px]"><option value="true">On</option><option value="false">Off</option></select><button className="btn-soft btn-sm h-8 px-2 text-[9px]">Save</button></form></div></div>)}{!selectedEnts.length ? <div className="p-4 text-[11px] text-muted">No entitlements. Choose a plan first.</div> : null}</div>
            <details className="border-t border-line"><summary className="cursor-pointer list-none px-4 py-3 text-[11px] font-semibold text-blue">Add / override a feature</summary><form action={adminSetFeature} className="grid gap-2 border-t border-line p-4 sm:grid-cols-2"><input type="hidden" name="tenant_id" value={selected.id} /><div className="sm:col-span-2"><label className="label">Feature key</label><select name="feature_key" className="select">{featureKeys.map(k => <option key={k} value={k}>{k}</option>)}</select></div><div><label className="label">Enabled</label><select name="enabled" className="select"><option value="true">On</option><option value="false">Off</option></select></div><div><label className="label">Limit (blank = unlimited)</label><input name="limit_value" type="number" className="input" /></div><div className="sm:col-span-2"><button className="btn-primary btn-sm">Save override</button></div></form></details>
          </Card>
        </div> : null}
      </div>
    </div>
  );
}
