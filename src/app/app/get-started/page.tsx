import Link from 'next/link';
import { ArrowRight, Check, Circle, Settings2, Sparkles } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getModuleOnboarding, progress } from '@/lib/onboarding';
import { PageHeader, Card, Progress } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function GetStartedPage() {
  const ctx = await requireAuth();
  const supabase = await createClient();
  const modules = await getModuleOnboarding(ctx, supabase);
  const all = modules.flatMap((m) => m.steps);
  const total = progress(all);
  const core = modules.filter((m) => ['workspace','sell','catalog'].includes(m.key)).flatMap((m) => m.steps);
  const coreProgress = progress(core);
  return (
    <div>
      <PageHeader kicker="Guided setup" title="Get your shop working." description="A short, practical checklist for each part of Axiora. Nothing here adds sample data." actions={<Link href="/app/settings" className="btn-soft btn-sm"><Settings2 size={14} /> Workspace settings</Link>} />
      <Card className="border-blue/15 bg-[#F5F9FF]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-blue">Your progress</div><div className="mt-1 text-2xl font-semibold tracking-[-.04em]">{total.done} of {total.total} steps done</div><p className="mt-1 text-[11px] text-muted">{coreProgress.pct === 100 ? 'The core shop is ready. Keep going with the modules you use.' : 'Finish Workspace, Sell and Catalog first. That is enough to start billing.'}</p></div>
          <div className="w-full max-w-[260px]"><div className="mb-1 flex justify-between text-[10px] text-muted"><span>Setup</span><span>{total.pct}%</span></div><Progress value={total.pct} tone="blue" /><div className="mt-2 text-right text-[9px] text-muted">Core: {coreProgress.done}/{coreProgress.total}</div></div>
        </div>
      </Card>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {modules.map((m) => { const p = progress(m.steps); const next = m.steps.find((s) => !s.done); return <Card key={m.key} className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2"><div><div className="text-sm font-semibold">{m.label}</div><div className="mt-0.5 text-[11px] text-muted">{m.description}</div></div><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${p.pct === 100 ? 'bg-teal/10 text-teal' : 'bg-soft text-muted'}`}>{p.done}/{p.total}</span></div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-soft"><div className={`h-full rounded-full ${p.pct === 100 ? 'bg-teal' : 'bg-blue'}`} style={{ width: `${p.pct}%` }} /></div>
          <div className="mt-3 space-y-1.5">{m.steps.map((s) => <div key={s.label} className="flex items-center gap-2 text-[11px]">{s.done ? <Check size={13} className="shrink-0 text-teal" /> : <Circle size={13} className="shrink-0 text-[#C7C7CC]" />}<span className={s.done ? 'text-muted line-through' : 'text-ink'}>{s.label}</span></div>)}</div>
          <div className="mt-4 flex flex-wrap gap-2">{next ? <Link href={next.href} className="btn-primary btn-sm">{next.cta} <ArrowRight size={13} /></Link> : <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal"><Check size={13} /> Complete</span>}<Link href={m.settingsHref} className="btn-soft btn-sm">{m.key === 'workspace' ? 'Settings' : 'Module settings'}</Link></div>
        </Card>; })}
      </div>
      <div className="mt-3 rounded-[18px] border border-line bg-soft p-4 text-[11px] leading-relaxed text-muted"><div className="flex items-center gap-2 font-semibold text-ink"><Sparkles size={14} className="text-blue" /> One step at a time.</div>Each module has its own settings. Change a label, payment method or default without affecting the rest of the shop.</div>
    </div>
  );
}
