import Link from 'next/link';
import { ArrowRight, BarChart3, Download, PieChart, ReceiptText, TrendingUp, Wallet } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fmtDate, lkr, num } from '@/lib/utils';
import { PageHeader, Stat, Card } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function ReportsPage() {
  const ctx = await requireAuth();
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data: sales }, { data: items }] = await Promise.all([
    supabase.from('sales').select('id,total,subtotal,tax,payment_method,created_at,status').eq('store_id', ctx.activeStore.id).gte('created_at', since).eq('status', 'completed'),
    supabase.from('sale_items').select('name,qty,line_total,cost_price,sale_id,sales!inner(store_id,created_at,status)').eq('sales.store_id', ctx.activeStore.id).gte('sales.created_at', since),
  ]);
  const total = (sales || []).reduce((s, x) => s + Number(x.total), 0);
  const bills = sales?.length || 0;
  const avg = bills ? total / bills : 0;
  const gross = (items || []).reduce((s: number, x: any) => s + Number(x.line_total) - Number(x.cost_price) * Number(x.qty), 0);
  const byDay = new Map<string, number>();
  for (const s of sales || []) { const d = String(s.created_at).slice(0,10); byDay.set(d, (byDay.get(d) || 0) + Number(s.total)); }
  const days = Array.from({ length: 14 }).map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (13-i)); const k = d.toISOString().slice(0,10); return { date: k, total: byDay.get(k) || 0 }; });
  const max = Math.max(1, ...days.map(d => d.total));
  const methods = new Map<string, number>();
  for (const s of sales || []) methods.set(s.payment_method, (methods.get(s.payment_method) || 0) + Number(s.total));
  const top = new Map<string, { qty: number; revenue: number }>();
  for (const i of items || []) { const x = top.get(i.name) || { qty: 0, revenue: 0 }; x.qty += Number(i.qty); x.revenue += Number(i.line_total); top.set(i.name, x); }
  const topRows = [...top.entries()].sort((a,b)=>b[1].revenue-a[1].revenue).slice(0,8);
  return (
    <div>
      <PageHeader kicker="Reports" title="The numbers" description="A clean read of the last 30 days at this store. Export anything you need for the accountant." actions={<><Link href="/app/reports/profit" className="btn-primary btn-sm"><PieChart size={14} /> Profit & breakeven</Link><Link href="/api/export?type=sales" className="btn-soft btn-sm"><Download size={14} /> Sales CSV</Link><Link href="/api/export?type=products" className="btn-soft btn-sm"><Download size={14} /> Stock CSV</Link></>} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Revenue · 30d" value={lkr(total, true)} hint={`${fmtDate(since)} to today`} icon={<Wallet size={15} />} />
        <Stat label="Bills" value={num(bills)} hint={`${lkr(avg)} average`} icon={<ReceiptText size={15} />} />
        <Stat label="Gross profit" value={lkr(gross, true)} hint={`${total ? Math.round(gross/total*100) : 0}% margin`} tone="good" icon={<TrendingUp size={15} />} />
        <Stat label="Tax collected" value={lkr((sales||[]).reduce((s,x)=>s+Number(x.tax),0), true)} hint="Output tax" icon={<BarChart3 size={15} />} />
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1.3fr_.7fr]">
        <Card>
          <div className="flex items-center justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Daily revenue · 14 days</div><div className="mt-1 text-lg font-semibold">{lkr(days.reduce((s,d)=>s+d.total,0))}</div></div><span className="pill">Live SQL</span></div>
          <div className="mt-5 flex h-40 items-end gap-1.5">{days.map((d) => <div key={d.date} className="group flex flex-1 flex-col items-center gap-1"><div className="relative w-full rounded-t-md bg-blue/75" style={{ height: `${Math.max(5,(d.total/max)*100)}%` }}><span className="absolute -top-6 left-1/2 hidden -translate-x-1/2 rounded bg-ink px-1.5 py-1 text-[8px] text-white group-hover:block">{lkr(d.total, true)}</span></div><span className="text-[8px] text-muted">{new Date(d.date).toLocaleDateString('en-LK',{day:'2-digit'})}</span></div>)}</div>
        </Card>
        <Card>
          <div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Payment mix</div>
          <div className="mt-3 space-y-2.5">{[...methods.entries()].sort((a,b)=>b[1]-a[1]).map(([m,v]) => <div key={m}><div className="flex justify-between text-[11px]"><span className="capitalize text-muted">{m}</span><span className="font-semibold">{lkr(v)}</span></div><div className="mt-1 h-1.5 rounded-full bg-line/70"><div className="h-full rounded-full bg-teal" style={{ width: `${total ? (v/total)*100 : 0}%` }} /></div></div>)}{!methods.size?<div className="text-xs text-muted">No completed sales.</div>:null}</div>
        </Card>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card className="p-0"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Top products by revenue</div><div className="divide-y divide-line/70">{[...topRows].map(([name,x])=><div key={name} className="flex items-center justify-between gap-3 px-4 py-2.5"><div className="min-w-0"><div className="truncate text-[12px] font-semibold">{name}</div><div className="text-[10px] text-muted">{num(x.qty)} sold</div></div><div className="text-right text-[12px] font-semibold">{lkr(x.revenue)}</div></div>)}{!topRows.length?<div className="p-8 text-center text-xs text-muted">No item data yet.</div>:null}</div></Card>
        <Card className="p-0"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Recent days</div><div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th className="text-right">Sales</th><th className="text-right">Share</th></tr></thead><tbody>{days.slice().reverse().slice(0,8).map(d=><tr key={d.date}><td className="text-[11px]">{fmtDate(d.date)}</td><td className="text-right text-[11px] font-semibold">{lkr(d.total)}</td><td className="text-right text-[10px] text-muted">{total?Math.round(d.total/total*100):0}%</td></tr>)}</tbody></table></div></Card>
      </div>
    </div>
  );
}
