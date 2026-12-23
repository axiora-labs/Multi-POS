'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import type { Brief } from '@/lib/types';

const tones = { good: 'text-[#248A3D]', warn: 'text-[#B26A00]', bad: 'text-rose', default: 'text-ink' } as const;

export function BriefCard({ storeId, initial, enabled }: { storeId: string; initial: Brief | null; enabled: boolean }) {
  const [brief, setBrief] = useState<Brief | null>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function generate() {
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/ai/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ store_id: storeId, force: Boolean(brief) }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not prepare your brief.');
      setBrief(data.brief);
      if (data.rate_limited) setError('You just refreshed. Try again in about 30 minutes.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not prepare your brief.');
    } finally { setLoading(false); }
  }

  if (!enabled) {
    return <div className="card p-5"><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.12em] text-muted"><Sparkles size={13} className="text-blue" /> Ask Axiora</div><h2 className="mt-2 text-lg font-semibold tracking-[-.02em]">Turn everyday numbers into a simple plan.</h2><p className="mt-1.5 text-sm text-muted">The Daily Brief is available on Growth and Pro.</p><Link href="/app/billing" className="btn-primary btn-sm mt-4">See plans <ArrowRight size={13} /></Link></div>;
  }

  return (
    <div className="card overflow-hidden p-0">
      <div className="border-b border-line bg-soft/60 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.12em] text-blue"><Sparkles size={14} /> Ask Axiora</div>
          {brief ? <span className="rounded-full bg-white px-2.5 py-1 text-[9px] font-medium text-muted shadow-sm">{brief.cached ? 'Today’s brief' : brief.model === 'local-rules' ? 'Local brief' : 'AI brief'}</span> : null}
        </div>
        {brief ? (
          <>
            <div className="mt-1.5 text-[11px] text-muted">{brief.greeting}</div>
            <h2 className="mt-1 max-w-2xl text-xl font-semibold leading-tight tracking-[-.03em]">{brief.headline}</h2>
            <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-muted">{brief.summary}</p>
          </>
        ) : (
          <>
            <h2 className="mt-2 text-xl font-semibold leading-tight tracking-[-.03em]">What should I do today?</h2>
            <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-muted">Tap once. Axiora reads your sales, stock, credit and weather, then gives you three simple things to do.</p>
          </>
        )}
      </div>
      {brief ? (
        <>
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {brief.numbers.map((n) => <div key={n.label} className="bg-white px-4 py-3"><div className="text-[9px] uppercase tracking-[.06em] text-muted">{n.label}</div><div className={`mt-1 text-sm font-semibold ${tones[n.tone || 'default']}`}>{n.value}</div></div>)}
          </div>
          <div className="divide-y divide-line">
            {brief.actions.map((a, i) => (
              <div key={i} className="flex gap-3 px-5 py-4">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue/[.08] text-[10px] font-semibold text-blue">{String(i + 1).padStart(2, '0')}</div>
                <div className="min-w-0"><div className="text-[12px] font-semibold leading-snug">{a.title}</div><div className="mt-0.5 text-[11px] leading-relaxed text-muted">{a.detail}</div>{a.impact ? <div className="mt-1 text-[10px] text-[#248A3D]">{a.impact}</div> : null}</div>
                {a.link ? <Link href={a.link} className="ml-auto mt-0.5 hidden shrink-0 text-muted hover:text-ink sm:block"><ArrowRight size={15} /></Link> : null}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-[9px] text-muted"><span>Confidence: {brief.confidence}</span><button onClick={generate} disabled={loading} className="inline-flex items-center gap-1.5 font-semibold text-muted hover:text-ink disabled:opacity-50">{loading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Refresh</button></div>
        </>
      ) : (
        <div className="p-5 pt-4">
          {error ? <div className="mb-3 rounded-[12px] border border-rose/20 bg-rose/[.04] px-3 py-2 text-[11px] text-rose">{error}</div> : null}
          <button onClick={generate} disabled={loading} className="btn-primary w-full">{loading ? <><Loader2 size={15} className="animate-spin" /> Reading your shop…</> : <><Sparkles size={15} /> Prepare today&apos;s brief</>}</button>
          <div className="mt-2 text-center text-[9px] text-muted">Only when you ask · built from your data</div>
        </div>
      )}
    </div>
  );
}
