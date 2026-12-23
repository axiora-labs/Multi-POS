'use client';
import { useState } from 'react';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';

export function NewsImpact({ postId, enabled, language = 'en' }: { postId: string; enabled: boolean; language?: 'en'|'si'|'ta' }) {
  const [data, setData] = useState<{ impact: string; actions: string[]; confidence: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function run() {
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/ai/news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ post_id: postId, language }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Could not analyse this story.');
      setData(j);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not analyse this story.'); }
    finally { setLoading(false); }
  }

  if (!enabled) return <div className="rounded-xl border border-line bg-paper p-4 text-[11px] text-muted">News analysis is included in <span className="font-semibold text-ink">Growth and Pro</span>. <a href="/app/billing" className="font-semibold text-blue">See plans</a></div>;

  return (
    <div className="mt-5 rounded-2xl border border-blue/15 bg-blue/[.03] p-4">
      <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.12em] text-blue"><Sparkles size={13} /> What this means for your shop</div>{data ? <span className="text-[9px] text-muted">Confidence: {data.confidence}</span> : null}</div>
      {data ? <div className="mt-3"><p className="text-[12px] leading-relaxed text-ink2">{data.impact}</p><div className="mt-3 space-y-1.5">{data.actions.map((a, i) => <div key={i} className="flex gap-2 text-[11px]"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue" />{a}</div>)}</div></div> : <button onClick={run} disabled={loading} className="btn-blue btn-sm mt-3">{loading ? <><Loader2 size={13} className="animate-spin" /> Reading the story…</> : <>Analyse for my business <ArrowRight size={13} /></>}</button>}
      {error ? <div className="mt-2 text-[11px] text-rose">{error}</div> : null}
    </div>
  );
}
