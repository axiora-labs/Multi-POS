import Link from 'next/link';
import { ArrowRight, CloudRain, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getWeather } from '@/lib/weather';
import { getAiUsage } from '@/lib/ai-limits';
import { AiUsageCard } from '@/components/ai-usage';
import { lkr } from '@/lib/utils';
import { BriefCard } from '@/components/brief-card';
import { AskAxiora } from '@/components/ask-axiora';
import { PageHeader, Card } from '@/components/ui';
import type { Brief } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function InsightsPage() {
  const ctx = await requireAuth();
  const supabase = await createClient();
  const storeId = ctx.activeStore.id;
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: briefRow }, { data: snapshotData }, weather, briefUsage, chatUsage, newsUsage] = await Promise.all([
    supabase.from('ai_briefs').select('output_json').eq('store_id', storeId).eq('brief_date', today).maybeSingle(),
    supabase.rpc('get_brief_snapshot', { p_store_id: storeId }),
    getWeather(ctx.activeStore.district || ''),
    getAiUsage(ctx, 'brief'),
    getAiUsage(ctx, 'chat'),
    getAiUsage(ctx, 'news'),
  ]);
  const snap = (snapshotData || {}) as any;
  const initialBrief = briefRow?.output_json ? { ...(briefRow.output_json as Brief), cached: true } : null;
  const wet = weather.days.slice(0, 3).some((d) => d.rain >= 60);
  const rainAt3 = weather.hours.find((h) => new Date(h.time).getHours() === 15);
  return (
    <div>
      <PageHeader kicker="Your AI shop assistant" title="Ask Axiora" description="A short brief and honest answers about your shop. It only looks at your real data — and only when you ask." actions={<Link href="/app/news" className="btn-soft btn-sm">Business news <ArrowRight size={13} /></Link>} />
      <div className="grid gap-3 lg:grid-cols-[1.35fr_.85fr]">
        <div className="min-w-0 space-y-3">
          <BriefCard storeId={storeId} initial={initialBrief} enabled={can(ctx, 'ai.brief')} />
          <AskAxiora storeId={storeId} enabled={can(ctx, 'ai.copilot')} />
        </div>
        <div className="min-w-0 space-y-3">
          <Card>
            <div className="flex items-start justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Weather · {weather.district}</div><div className="mt-1 text-xl font-semibold tracking-[-.03em]">{weather.current.temp}°C</div><div className="text-[11px] text-muted">{weather.current.label}</div>{rainAt3 ? <div className="mt-1 text-[9px] text-blue">3pm · {rainAt3.rain_probability}% rain</div> : null}</div><div className="rounded-[12px] bg-amber/10 p-2 text-amber">{wet ? <CloudRain size={18} /> : <Sun size={18} />}</div></div>
            <div className="mt-3 grid grid-cols-3 gap-1.5">{weather.days.slice(0, 3).map((d) => <div key={d.date} className="rounded-[10px] bg-soft p-2 text-center"><div className="text-[9px] text-muted">{new Date(d.date).toLocaleDateString('en-LK', { weekday: 'short' })}</div><div className="mt-1 text-[12px] font-semibold">{d.max}°</div><div className="text-[9px] text-blue">{d.rain}%</div></div>)}</div>
            <p className="mt-3 rounded-[12px] bg-soft p-3 text-[11px] leading-relaxed text-muted">{wet ? 'Rain is likely. Plan delivery cover and expect softer walk-in trade.' : 'Mostly dry. Normal staffing should hold.'}</p>
          </Card>
          <AiUsageCard brief={briefUsage} chat={chatUsage} news={newsUsage} />
          <Card>
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.12em] text-muted"><Sparkles size={13} className="text-blue" /> What I can see</div>
            <div className="mt-3 space-y-2 text-[11px]"><div className="flex justify-between"><span className="text-muted">7-day sales</span><span className="font-semibold">{lkr(snap.seven_day_sales || 0)}</span></div><div className="flex justify-between"><span className="text-muted">Gross profit</span><span className="font-semibold">{lkr(snap.gross_profit_7d || 0)}</span></div><div className="flex justify-between"><span className="text-muted">Stockouts</span><span className="font-semibold">{snap.stockouts || 0}</span></div><div className="flex justify-between"><span className="text-muted">Credit outstanding</span><span className="font-semibold">{lkr(snap.credit_outstanding || 0)}</span></div></div>
            <div className="mt-4 flex items-start gap-2 rounded-[12px] bg-soft p-3 text-[10px] leading-relaxed text-muted"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#248A3D]" /> No invented numbers. No access to another shop. No automatic runs.</div>
          </Card>
        </div>
      </div>
    </div>
  );
}
