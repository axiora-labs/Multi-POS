import Link from 'next/link';
import { ArrowRight, Cpu, Database, Sparkles } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { fmtDateTime, lkr } from '@/lib/utils';
import { Badge, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function AdminAI() {
  const { supabase } = await requireAdmin();
  const { data: briefs } = await supabase.from('ai_briefs').select('*, tenant:tenants(name), store:stores(name)').order('created_at', { ascending: false }).limit(30);
  const { count: messages } = await supabase.from('ai_messages').select('id', { count: 'exact', head: true });
  const { count: runs } = await supabase.from('ai_briefs').select('id', { count: 'exact', head: true });
  return (
    <div>
      <PageHeader kicker="AI operations" title="Briefs & models" description="What the assistant generated, for whom, and whether the real model or the fallback is active." actions={<Link href="/admin" className="btn-soft btn-sm">Overview</Link>} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Brief runs" value={runs || 0} hint="All time" icon={<Sparkles size={15} />} />
        <Stat label="Chat messages" value={messages || 0} hint="Ask Axiora" icon={<Database size={15} />} />
        <Stat label="Provider" value={process.env.DEEPSEEK_API_KEY ? 'DeepSeek' : 'Fallback'} hint={process.env.DEEPSEEK_API_KEY ? 'Key configured' : 'Add DEEPSEEK_API_KEY'} tone={process.env.DEEPSEEK_API_KEY ? 'good' : 'warn'} icon={<Cpu size={15} />} />
        <Stat label="Model" value="flash" hint="V4-Pro for complex" icon={<ArrowRight size={15} />} />
      </div>
      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Recent brief runs</div><table className="table"><thead><tr><th>Tenant</th><th>Store</th><th>Date</th><th>Model</th><th>Status</th><th className="text-right">Cost</th></tr></thead><tbody>{(briefs||[]).map((b:any)=><tr key={b.id}><td className="font-medium">{b.tenant?.name}</td><td>{b.store?.name}</td><td className="text-[11px] text-muted">{fmtDateTime(b.created_at)}</td><td><Badge tone={b.provider==='deepseek'?'blue':'amber'}>{b.model || b.provider}</Badge></td><td><Badge tone={b.status==='ready'?'teal':'amber'}>{b.status}</Badge></td><td className="text-right text-[11px]">{lkr(b.cost_lkr || 0)}</td></tr>)}{!briefs?.length?<tr><td colSpan={6} className="py-10 text-center text-sm text-muted">No AI briefs generated yet. Open a shop dashboard and tap the button.</td></tr>:null}</tbody></table></div>
      <div className="mt-3 card p-4 text-[11px] leading-relaxed text-muted"><div className="font-semibold text-ink">Cost guardrails</div>The brief is cached per tenant/store/day, limited to one generation per 30 minutes and 3–5 per day. If the DeepSeek key is missing or the call fails, the app still produces a deterministic local brief from the same snapshot, so the shop is never blocked.</div>
    </div>
  );
}
