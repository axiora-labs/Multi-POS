'use client';
import { useRef, useState } from 'react';
import { ArrowUp, Loader2, Sparkles } from 'lucide-react';

type Msg = { role: 'user'|'assistant'; content: string };

const prompts = [
  'What should I do about credit this week?',
  'Which products will run out first?',
  'How did sales do this week?',
  'Does the weather change my staffing?',
];

export function AskAxiora({ storeId, enabled }: { storeId: string; enabled: boolean }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  async function ask(q: string) {
    if (!q.trim() || busy) return;
    setBusy(true); setError('');
    const next = [...messages, { role: 'user' as const, content: q.trim() }];
    setMessages(next); setInput('');
    try {
      const res = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ store_id: storeId, question: q.trim(), history: next.slice(-6) }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Axiora could not answer.');
      setMessages([...next, { role: 'assistant', content: data.answer }]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (e) { setError(e instanceof Error ? e.message : 'Axiora could not answer.'); }
    finally { setBusy(false); }
  }

  if (!enabled) return <div className="card p-5"><div className="flex items-center gap-2 text-sm font-semibold"><Sparkles size={16} className="text-blue" /> Ask Axiora</div><p className="mt-2 text-sm text-muted">Grounded questions about your own shop are available on Growth and Pro.</p><a href="/app/billing" className="btn-primary btn-sm mt-3">See plans</a></div>;

  return (
    <div className="card overflow-hidden p-0">
      <div className="border-b border-line p-4 sm:p-5"><div className="flex items-center gap-2 text-sm font-semibold"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-white"><Sparkles size={14} /></span> Ask Axiora</div><p className="mt-1.5 text-[11px] text-muted">Grounded in your sales, stock, credit and weather. No invented numbers.</p></div>
      <div className="min-h-[220px] space-y-3 p-4 sm:p-5">
        {messages.length === 0 ? <div className="flex flex-wrap gap-1.5">{prompts.map((p) => <button key={p} onClick={() => ask(p)} className="rounded-full border border-line bg-paper px-3 py-2 text-left text-[10px] font-medium text-ink2 hover:border-blue/40">{p}</button>)}</div> : null}
        {messages.map((m, i) => <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[12px] leading-relaxed ${m.role === 'user' ? 'bg-ink text-white' : 'bg-soft text-ink'}`}>{m.content}</div></div>)}
        {busy ? <div className="flex justify-start"><div className="rounded-2xl bg-paper px-3.5 py-2.5 text-[11px] text-muted"><Loader2 size={13} className="inline animate-spin" /> Reading your shop…</div></div> : null}
        {error ? <div className="rounded-xl border border-rose/20 bg-rose/5 px-3 py-2 text-[11px] text-rose">{error}</div> : null}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex gap-2 border-t border-line p-3"><input value={input} onChange={(e) => setInput(e.target.value)} className="input" placeholder="Ask about stock, credit, sales…" /><button disabled={busy || !input.trim()} className="btn-primary aspect-square px-3" aria-label="Send"><ArrowUp size={16} /></button></form>
    </div>
  );
}
