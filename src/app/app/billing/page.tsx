import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Check, Clock3, ShieldCheck, Sparkles } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { requestPlan } from '@/app/actions';
import { PLAN_META, PLAN_ORDER } from '@/lib/plans';
import { Flash, PageHeader, Card } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const current = ctx.tenant.plan;
  const supabase = await createClient();
  const { data: pending } = await supabase.from('billing_requests').select('*').eq('tenant_id', ctx.tenant.id).eq('status', 'pending').order('created_at', { ascending: false }).maybeSingle();
  const trialDays = ctx.tenant.trial_ends_at ? Math.max(0, Math.ceil((new Date(ctx.tenant.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;
  const expired = ctx.tenant.status === 'trial' && Boolean(ctx.tenant.trial_ends_at) && new Date(ctx.tenant.trial_ends_at!).getTime() < Date.now();
  return (
    <div>
      <PageHeader kicker="Plan & activation" title="Choose the plan that fits your shop." description="Start with a 3-day trial. To activate a paid plan, send a request; Axiora will contact you to arrange payment. No card is stored in the app." actions={<Link href="/app/settings" className="btn-soft btn-sm">Settings</Link>} />
      <Flash error={sp.error} message={sp.message} />
      {expired ? <div className="mb-3 rounded-[18px] border border-amber/25 bg-amber/[.06] p-4"><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.1em] text-[#B26A00]"><Clock3 size={13} /> Trial ended</div><div className="mt-1 text-sm font-semibold">Your shop data is safe. Request a plan to keep billing, stock and team access.</div><p className="mt-1 text-[11px] text-muted">You can still sign in, choose a plan and export your data. Ask Axiora and the till are paused until activation.</p></div> : null}
      {pending ? <div className="mb-3 rounded-[18px] border border-blue/15 bg-[#F5F9FF] p-4"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.1em] text-blue">Request pending</div><div className="mt-1 text-sm font-semibold">{PLAN_META[pending.plan as keyof typeof PLAN_META]?.name} · LKR {Number(pending.amount_lkr).toLocaleString()}/month</div><div className="mt-0.5 text-[11px] text-muted">Sent {new Date(pending.created_at).toLocaleDateString('en-LK')}. We will contact you using the details on your account.</div></div><span className="pill-blue">Awaiting activation</span></div></div> : null}
      <div className="grid gap-3 lg:grid-cols-3">
        {PLAN_ORDER.map((code) => {
          const p = PLAN_META[code];
          const active = current === code && ctx.tenant.status === 'active';
          const requested = pending?.plan === code;
          return <div key={code} className={`card p-5 ${active ? 'border-blue ring-1 ring-blue/15' : ''}`}>
            <div className="flex items-center justify-between"><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">{p.name}</div>{active ? <span className="pill-blue">Current plan</span> : code === 'growth' ? <span className="pill-blue">Most popular</span> : null}</div>
            <div className="mt-3 text-[28px] font-semibold tracking-[-.045em]">{p.price.toLocaleString()} <span className="text-xs font-normal text-muted">LKR / month</span></div>
            <p className="mt-2 min-h-[42px] text-[12px] leading-relaxed text-muted">{p.blurb}</p>
            <div className="mt-4 space-y-1.5">{p.features.map((f) => <div key={f} className="flex gap-2 text-[11px] text-ink2"><Check size={12} className="mt-0.5 shrink-0 text-[#248A3D]" />{f}</div>)}</div>
            <div className="mt-3 text-[9px] text-muted">{p.limits}</div>
            {active ? <div className="mt-4 rounded-full bg-soft py-2.5 text-center text-[10px] font-semibold text-muted">Active</div> : requested ? <div className="mt-4 rounded-full border border-blue/15 bg-blue/[.05] py-2.5 text-center text-[10px] font-semibold text-blue">Request pending</div> : ctx.role === 'owner' ? <form action={requestPlan} className="mt-4 space-y-2"><input type="hidden" name="plan" value={code} /><input name="note" className="input text-[11px]" placeholder="Anything we should know? (optional)" /><button className={`w-full rounded-full px-4 py-3 text-xs font-semibold ${code === 'growth' ? 'bg-ink text-white' : 'border border-line bg-white text-ink hover:bg-soft'}`}>Request {p.name} <ArrowRight size={13} className="ml-1 inline" /></button></form> : <div className="mt-4 rounded-full bg-soft py-2.5 text-center text-[10px] text-muted">Ask the owner to activate</div>}
          </div>;
        })}
      </div>
      <Card className="mt-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><div className="rounded-[12px] bg-[#F5F9FF] p-2 text-blue"><ShieldCheck size={18} /></div><div><div className="text-sm font-semibold">How activation works</div><p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted">Send a plan request. We confirm the shop and arrange payment by bank transfer, card terminal or LankaQR. Once received, the plan is activated in the Axiora console and your workspace continues with all data intact.</p></div></div><div className="flex shrink-0 items-center gap-2 text-[10px] text-muted"><Sparkles size={13} className="text-blue" /> No card stored in Axiora</div></div>
      </Card>
    </div>
  );
}
