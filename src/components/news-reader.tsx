'use client';
import { useMemo, useState } from 'react';
import { ArrowUpRight, CalendarDays, Newspaper, X } from 'lucide-react';
import { NewsImpact } from '@/components/news-impact';

type Lang = 'en' | 'si' | 'ta';
type Post = {
  id: string; title: string; title_si: string | null; title_ta: string | null;
  summary: string | null; summary_si: string | null; summary_ta: string | null;
  body: string | null; body_si: string | null; body_ta: string | null;
  category: string; source_name: string | null; source_url: string | null; published_at: string | null;
};

const langLabel: Record<Lang, string> = { en: 'English', si: 'සිංහල', ta: 'தமிழ்' };
function pick(p: Post, lang: Lang, field: 'title' | 'summary' | 'body') {
  const suffix = lang === 'en' ? '' : `_${lang}`;
  return (p as any)[`${field}${suffix}`] || (p as any)[field] || '';
}
function date(v: string | null) {
  return v ? new Date(v).toLocaleDateString('en-LK', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
}

export function NewsReader({ posts, enabled }: { posts: Post[]; enabled: boolean }) {
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState<Post | null>(null);
  const [lang, setLang] = useState<Lang>('en');
  const categories = useMemo(() => ['All', ...Array.from(new Set(posts.map((p) => p.category)))], [posts]);
  const list = category === 'All' ? posts : posts.filter((p) => p.category === category);

  return (
    <div>
      <div className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar">{categories.map((c) => <button key={c} onClick={() => setCategory(c)} className={`shrink-0 rounded-full border px-3.5 py-2 text-[10px] font-semibold ${category === c ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted'}`}>{c}</button>)}</div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => (
          <article key={p.id} className="card flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-center justify-between"><span className="pill-blue">{p.category}</span><span className="text-[9px] text-muted">{date(p.published_at)}</span></div>
            <h2 className="mt-3 text-[15px] font-semibold leading-snug tracking-[-.02em]">{p.title}</h2>
            <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-muted">{p.summary}</p>
            <div className="mt-auto flex items-center justify-between border-t border-line pt-3"><div className="flex gap-1.5 text-[9px] text-muted"><span>EN</span><span>සි</span><span>த</span></div><button onClick={() => { setSelected(p); setLang('en'); }} className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue">Read more <ArrowUpRight size={12} /></button></div>
          </article>
        ))}
        {!list.length ? <div className="card col-span-full p-10 text-center text-sm text-muted">No stories in this category yet.</div> : null}
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => setSelected(null)}>
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-white p-5 sm:rounded-[28px] sm:p-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3"><div><span className="pill-blue">{selected.category}</span><h2 className="mt-2 text-2xl font-semibold leading-tight tracking-[-.035em]">{pick(selected, lang, 'title')}</h2><div className="mt-1 flex items-center gap-2 text-[10px] text-muted"><CalendarDays size={11} /> {date(selected.published_at)}</div></div><button onClick={() => setSelected(null)} className="rounded-full p-2 text-muted hover:bg-soft"><X size={18} /></button></div>
            <div className="mt-4 flex gap-1.5 rounded-full bg-soft p-1">{(['en','si','ta'] as Lang[]).map((l) => <button key={l} onClick={() => setLang(l)} className={`flex-1 rounded-full px-3 py-2 text-[11px] font-semibold ${lang === l ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}>{langLabel[l]}</button>)}</div>
            <p className="mt-4 text-[13px] font-medium leading-relaxed">{pick(selected, lang, 'summary')}</p>
            <div className="mt-3 whitespace-pre-line text-[12px] leading-relaxed text-muted">{pick(selected, lang, 'body')}</div>
            {selected.source_url ? <a href={selected.source_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-[10px] font-semibold text-blue">Source: {selected.source_name || 'Open link'} <ArrowUpRight size={11} /></a> : null}
            <NewsImpact postId={selected.id} enabled={enabled} language={lang} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
