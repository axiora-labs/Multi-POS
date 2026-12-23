import { BarChart3, Lock, Sparkles } from 'lucide-react';
import type { AiUsage } from '@/lib/ai-limits';

function Row({ label, used, limit, accent }: { label: string; used: number; limit: number; accent: string }) {
  const unlimited = limit === 0;
  const pct = unlimited ? 0 : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  return (
    <div>
      <div className="flex items-center justify-between text-[10px]"><span className="text-muted">{label}</span><span className="font-semibold">{used}{unlimited ? '' : ` / ${limit}`}</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-soft">{unlimited ? <div className="h-full w-full bg-[#34C759]/40" /> : <div className={`h-full rounded-full ${accent}`} style={{ width: `${pct}%` }} />}</div>
    </div>
  );
}

export function AiUsageCard({ brief, chat, news }: { brief: AiUsage; chat: AiUsage; news: AiUsage }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-center justify-between"><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.12em] text-muted"><BarChart3 size={13} /> AI usage</div><span className="rounded-full bg-soft px-2 py-1 text-[9px] text-muted">Resets daily</span></div>
      <div className="mt-3 space-y-3">
        <Row label="Daily brief · today" used={brief.usedToday} limit={brief.dailyLimit} accent="bg-blue" />
        <Row label="Brief · this month" used={brief.usedMonth} limit={brief.monthlyLimit} accent="bg-blue/70" />
        <div className="h-px bg-line" />
        <Row label="Ask Axiora · today" used={chat.usedToday} limit={chat.dailyLimit} accent="bg-[#34C759]" />
        <Row label="Chats · this month" used={chat.usedMonth} limit={chat.monthlyLimit} accent="bg-[#34C759]/70" />
        {news.feature ? <><div className="h-px bg-line" /><Row label="News analysis · today" used={news.usedToday} limit={news.dailyLimit} accent="bg-[#FF9F0A]" /></> : <div className="flex items-center gap-2 rounded-[10px] bg-soft px-3 py-2 text-[10px] text-muted"><Lock size={12} /> News analysis is not included in Essential.</div>}
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[9px] text-muted"><Sparkles size={11} className="text-blue" /> Limits are enforced before any AI request.</div>
    </div>
  );
}
